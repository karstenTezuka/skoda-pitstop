import * as SQLite from 'expo-sqlite';

import type { TripRoute } from '@/domain/route';
import type { CarEvent, Telemetry, Trip, VehicleProfile } from '@/model/types';

import { mergeTrips } from './merge';
import {
  EVENT_COLUMNS,
  TRIP_COLUMNS,
  eventToRow,
  rowToEvent,
  rowToTrip,
  tripToRow,
  type EventRow,
  type TripRow,
} from './rows';
import { LATEST_VERSION, MIGRATIONS } from './schema';

const DB_NAME = 'pitstop.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/** Opens the database once and runs any pending migrations. */
export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
      await migrate(db);
      return db;
    })();
  }
  return dbPromise;
}

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < LATEST_VERSION) {
    const next = version + 1;
    // Bump user_version in the same transaction, so a crash can't re-run a migration
    // (ALTER TABLE ADD COLUMN isn't idempotent). PRAGMA can't be parameterised; it's a trusted integer.
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.execAsync(`${MIGRATIONS[version]}\nPRAGMA user_version = ${next};`);
    });
    version = next;
  }
}

function placeholders(count: number): string {
  return new Array(count).fill('?').join(', ');
}

/** Inserts or replaces rows in chunks small enough for SQLite's variable limit. */
async function upsert(
  db: SQLite.SQLiteDatabase,
  table: string,
  columns: string[],
  rows: Record<string, SQLite.SQLiteBindValue>[]
): Promise<void> {
  if (rows.length === 0) return;
  const perInsert = Math.max(1, Math.floor(900 / columns.length));
  const colList = columns.join(', ');
  // Exclusive so overlapping callers queue instead of nesting ("transaction within
  // a transaction"); expo-sqlite shares one connection per database.
  await db.withExclusiveTransactionAsync(async (txn) => {
    for (let i = 0; i < rows.length; i += perInsert) {
      const batch = rows.slice(i, i + perInsert);
      const values = batch.map(() => `(${placeholders(columns.length)})`).join(', ');
      const params = batch.flatMap((r) => columns.map((c) => r[c]));
      await txn.runAsync(`INSERT OR REPLACE INTO ${table} (${colList}) VALUES ${values}`, params);
    }
  });
}

export async function loadStoredTrips(): Promise<Trip[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<TripRow>('SELECT * FROM trips ORDER BY start_ts ASC');
  return rows.map(rowToTrip);
}

export async function loadStoredEvents(limit = 200): Promise<CarEvent[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<EventRow>('SELECT * FROM events ORDER BY ts DESC LIMIT ?', limit);
  return rows.map(rowToEvent);
}

/** Merges new cloud trips into history, writes them, and returns the full stored set. */
export async function saveTrips(incoming: Trip[]): Promise<Trip[]> {
  const stored = await loadStoredTrips();
  const merged = mergeTrips(stored, incoming);
  // Only the fetched trips can have changed; rewriting the whole history every sync gets slow as it grows.
  const touched = new Set(incoming.map((t) => t.id));
  const rows = merged.filter((t) => touched.has(t.id)).map(tripToRow);
  const db = await getDb();
  await upsert(db, 'trips', TRIP_COLUMNS as string[], rows as unknown as Record<string, SQLite.SQLiteBindValue>[]);
  return merged;
}

/** End of the newest stored trip, or null when there is no history yet. */
export async function latestStoredTripEnd(): Promise<number | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ end_ts: number | null }>('SELECT MAX(end_ts) AS end_ts FROM trips');
  return row?.end_ts ?? null;
}

export async function saveEvents(events: CarEvent[]): Promise<void> {
  const db = await getDb();
  await upsert(db, 'events', EVENT_COLUMNS as string[], events.map(eventToRow) as unknown as Record<string, SQLite.SQLiteBindValue>[]);
}

const PROFILE_KEY = 'profile';

export async function saveProfile(profile: VehicleProfile): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', PROFILE_KEY, JSON.stringify(profile));
}

export async function loadProfile(): Promise<VehicleProfile | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', PROFILE_KEY);
  return row ? (JSON.parse(row.value) as VehicleProfile) : null;
}

const TELEMETRY_KEY = 'telemetry';

/** The last reading from the car, so a restart without a connection shows real (if old) values. */
export async function saveTelemetry(telemetry: Telemetry): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', TELEMETRY_KEY, JSON.stringify(telemetry));
}

export async function loadTelemetry(): Promise<Telemetry | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', TELEMETRY_KEY);
  return row ? (JSON.parse(row.value) as Telemetry) : null;
}

export async function loadTripRoute(tripId: string): Promise<TripRoute | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ json: string }>('SELECT json FROM trip_routes WHERE trip_id = ?', tripId);
  return row ? (JSON.parse(row.json) as TripRoute) : null;
}

export async function saveTripRoute(route: TripRoute): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT OR REPLACE INTO trip_routes (trip_id, json) VALUES (?, ?)', route.tripId, JSON.stringify(route));
}

/** Wipes all stored car data (used by "delete all"). */
export async function clearAll(): Promise<void> {
  const db = await getDb();
  await db.execAsync('DELETE FROM trips; DELETE FROM events; DELETE FROM kv; DELETE FROM trip_routes;');
}
