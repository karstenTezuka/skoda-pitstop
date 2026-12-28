/**
 * Pure conversions between the app model and flat SQLite rows.
 * No SQLite import here, so these are unit-testable without a device.
 * Coordinates are stored as 0 when unknown; the mappers treat (0,0) as "no point".
 */
import type { CarEvent, CarEventType, Place, Trip } from '@/model/types';

export interface TripRow {
  id: string;
  source: string;
  start_ts: number;
  end_ts: number;
  distance_km: number;
  driver_score: number | null;
  max_speed_kmh: number;
  avg_speed_kmh: number;
  idle_s: number;
  driving_s: number;
  start_odo_km: number | null;
  end_odo_km: number | null;
  start_fuel_pct: number | null;
  end_fuel_pct: number | null;
  sudden_brakes: number;
  sudden_accels: number | null;
  speedings: number | null;
  sharp_turns: number | null;
  start_lat: number;
  start_lon: number;
  start_label: string | null;
  end_lat: number;
  end_lon: number;
  end_label: string | null;
  server_purpose: string | null;
}

export interface EventRow {
  id: string;
  ts: number;
  type: string;
  title: string;
  lat: number | null;
  lon: number | null;
  detail: string | null;
}

export function tripToRow(t: Trip): TripRow {
  return {
    id: t.id,
    source: t.source,
    start_ts: t.startTs,
    end_ts: t.endTs,
    distance_km: t.distanceKm,
    driver_score: t.driverScore,
    max_speed_kmh: t.maxSpeedKmh,
    avg_speed_kmh: t.avgSpeedKmh,
    idle_s: t.idleS,
    driving_s: t.drivingS,
    start_odo_km: t.startOdometerKm,
    end_odo_km: t.endOdometerKm,
    start_fuel_pct: t.startFuelPct,
    end_fuel_pct: t.endFuelPct,
    sudden_brakes: t.suddenBrakes,
    sudden_accels: t.suddenAccels,
    speedings: t.speedings,
    sharp_turns: t.sharpTurns,
    start_lat: t.start.lat,
    start_lon: t.start.lon,
    start_label: t.start.label ?? null,
    end_lat: t.end.lat,
    end_lon: t.end.lon,
    end_label: t.end.label ?? null,
    server_purpose: t.serverPurpose ?? null,
  };
}

function place(lat: number, lon: number, label: string | null): Place {
  const p: Place = { lat, lon };
  if (label) p.label = label;
  return p;
}

export function rowToTrip(r: TripRow): Trip {
  return {
    id: r.id,
    source: r.source as Trip['source'],
    startTs: r.start_ts,
    endTs: r.end_ts,
    distanceKm: r.distance_km,
    driverScore: r.driver_score,
    maxSpeedKmh: r.max_speed_kmh,
    avgSpeedKmh: r.avg_speed_kmh,
    idleS: r.idle_s,
    drivingS: r.driving_s,
    startOdometerKm: r.start_odo_km,
    endOdometerKm: r.end_odo_km,
    startFuelPct: r.start_fuel_pct,
    endFuelPct: r.end_fuel_pct,
    suddenBrakes: r.sudden_brakes,
    // Rows written before migration 2 read back as undefined.
    suddenAccels: r.sudden_accels ?? null,
    speedings: r.speedings ?? null,
    sharpTurns: r.sharp_turns ?? null,
    start: place(r.start_lat, r.start_lon, r.start_label),
    end: place(r.end_lat, r.end_lon, r.end_label),
    // Rows written before migration 4 read back as undefined.
    ...(r.server_purpose === 'personal' || r.server_purpose === 'business' ? { serverPurpose: r.server_purpose } : {}),
  };
}

export function eventToRow(e: CarEvent): EventRow {
  return {
    id: e.id,
    ts: e.ts,
    type: e.type,
    title: e.title,
    lat: e.location?.lat ?? null,
    lon: e.location?.lon ?? null,
    detail: e.detail ?? null,
  };
}

export function rowToEvent(r: EventRow): CarEvent {
  const e: CarEvent = { id: r.id, ts: r.ts, type: r.type as CarEventType, title: r.title };
  if (r.lat != null && r.lon != null) e.location = { lat: r.lat, lon: r.lon };
  if (r.detail) e.detail = r.detail;
  return e;
}

/** Column order shared by the INSERT statement and the values array. */
export const TRIP_COLUMNS: (keyof TripRow)[] = [
  'id',
  'source',
  'start_ts',
  'end_ts',
  'distance_km',
  'driver_score',
  'max_speed_kmh',
  'avg_speed_kmh',
  'idle_s',
  'driving_s',
  'start_odo_km',
  'end_odo_km',
  'start_fuel_pct',
  'end_fuel_pct',
  'sudden_brakes',
  'sudden_accels',
  'speedings',
  'sharp_turns',
  'start_lat',
  'start_lon',
  'start_label',
  'end_lat',
  'end_lon',
  'end_label',
  'server_purpose',
];

export const EVENT_COLUMNS: (keyof EventRow)[] = ['id', 'ts', 'type', 'title', 'lat', 'lon', 'detail'];
