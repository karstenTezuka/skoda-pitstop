/** SQLite schema and migrations. Each step runs once; user_version tracks progress. */

export const LATEST_VERSION = 5;

/** Ordered DDL; index i upgrades from version i to i+1. */
export const MIGRATIONS: string[] = [
  // 0 -> 1: trips, events, and a small key-value table for the cached profile.
  `
  CREATE TABLE trips (
    id TEXT PRIMARY KEY NOT NULL,
    source TEXT NOT NULL,
    start_ts INTEGER NOT NULL,
    end_ts INTEGER NOT NULL,
    distance_km REAL NOT NULL,
    driver_score INTEGER,
    max_speed_kmh INTEGER NOT NULL,
    avg_speed_kmh INTEGER NOT NULL,
    idle_s INTEGER NOT NULL,
    driving_s INTEGER NOT NULL,
    start_odo_km REAL,
    end_odo_km REAL,
    start_fuel_pct REAL,
    end_fuel_pct REAL,
    sudden_brakes INTEGER NOT NULL,
    start_lat REAL NOT NULL,
    start_lon REAL NOT NULL,
    start_label TEXT,
    end_lat REAL NOT NULL,
    end_lon REAL NOT NULL,
    end_label TEXT
  );
  CREATE INDEX idx_trips_start ON trips (start_ts);

  CREATE TABLE events (
    id TEXT PRIMARY KEY NOT NULL,
    ts INTEGER NOT NULL,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    lat REAL,
    lon REAL
  );
  CREATE INDEX idx_events_ts ON events (ts);

  CREATE TABLE kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  `,
  // 1 -> 2: driving events beyond sudden brakes (null = not reported).
  `
  ALTER TABLE trips ADD COLUMN sudden_accels INTEGER;
  ALTER TABLE trips ADD COLUMN speedings INTEGER;
  ALTER TABLE trips ADD COLUMN sharp_turns INTEGER;
  `,
  // 2 -> 3: estimated road routes, fetched once per trip and kept.
  `
  CREATE TABLE trip_routes (
    trip_id TEXT PRIMARY KEY NOT NULL,
    json TEXT NOT NULL
  );
  `,
  // 3 -> 4: event detail line (e.g. speed vs limit) and the trip's Personal/Business tag from the service.
  `
  ALTER TABLE events ADD COLUMN detail TEXT;
  ALTER TABLE trips ADD COLUMN server_purpose TEXT;
  `,
  // 4 -> 5: early eSIM syncs stored events stamped with the query time (not the event's own time) and
  // without detail, so they show as duplicate "today" alerts. Drop them; the next sync re-fetches 30 days.
  `
  DELETE FROM events;
  `,
];
