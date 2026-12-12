/**
 * Core app types. Units are SI-ish and explicit in names (km, L, kmh, C, V);
 * timestamps are epoch milliseconds; money is integer paise.
 */
import type { Paise } from '@/domain/money';

/** How a value was obtained. Drives the visible "est." / "entered" markers. */
export type Kind = 'measured' | 'estimated' | 'entered' | 'imported';

export type SourceId = 'cloud' | 'phone' | 'manual' | 'derived' | 'mock';

export interface GeoPoint {
  lat: number;
  lon: number;
}

export interface Place extends GeoPoint {
  /** Short human label, e.g. "Home" or "Indiranagar". */
  label?: string;
}

/** Latest snapshot of the car as reported by the telematics device. */
export interface Telemetry {
  ts: number;
  source: SourceId;
  engineOn: boolean;
  fuelPct: number | null;
  odometerKm: number | null;
  speedKmh: number | null;
  rpm: number | null;
  coolantC: number | null;
  intakeAirC: number | null;
  engineLoadPct: number | null;
  batteryV: number | null;
  milOn: boolean | null;
  distanceWithMilKm: number | null;
  distanceSinceDtcClearKm: number | null;
  /** Device mobile signal, 0–5 bars if known. */
  signalBars: number | null;
}

/** A point in a time series, e.g. battery voltage history. */
export interface SeriesPoint {
  ts: number;
  value: number;
}

export interface Trip {
  id: string;
  source: SourceId;
  startTs: number;
  endTs: number;
  distanceKm: number;
  /** 0–100 as reported by the telematics service; null when absent. */
  driverScore: number | null;
  maxSpeedKmh: number;
  avgSpeedKmh: number;
  idleS: number;
  drivingS: number;
  startOdometerKm: number | null;
  endOdometerKm: number | null;
  startFuelPct: number | null;
  endFuelPct: number | null;
  suddenBrakes: number;
  /** Other driving events; null when the source doesn't report that kind. */
  suddenAccels: number | null;
  speedings: number | null;
  sharpTurns: number | null;
  start: Place;
  end: Place;
}

/** The owner's own label for a trip; untagged trips count as personal. */
export type TripPurpose = 'personal' | 'business';

export type CarEventType =
  | 'engine_on'
  | 'engine_off'
  | 'sudden_brake'
  | 'sudden_accel'
  | 'speeding'
  | 'sharp_turn'
  | 'idle'
  | 'low_fuel'
  | 'low_battery'
  | 'tow'
  | 'impact'
  | 'dongle_removed'
  | 'geofence'
  | 'timefence'
  | 'route_deviation'
  | 'maintenance'
  | 'insurance'
  /** Anything we don't recognise; the title carries the cloud's own name. */
  | 'alarm';

/** Events that describe how the car was driven, counted per trip. */
export const DRIVING_EVENT_TYPES = ['speeding', 'sudden_brake', 'sudden_accel', 'sharp_turn'] as const satisfies readonly CarEventType[];

export interface CarEvent {
  id: string;
  ts: number;
  type: CarEventType;
  title: string;
  location?: GeoPoint;
}

export interface Parking {
  location: Place;
  since: number;
  source: SourceId;
}

export interface VehicleProfile {
  model: string;
  variant: string;
  engine: string;
  gearbox: string;
  colour: string;
  regNo: string;
  vin: string;
  /** Telematics "connected since", epoch ms. */
  connectedSince: number | null;
  insuranceExpiry: number | null;
  pucExpiry: number | null;
  warrantyEnd: number | null;
  servicePlanEnd: number | null;
}

export interface FuelFill {
  id: string;
  ts: number;
  litres: number;
  amountPaise: Paise;
  odometerKm: number;
  /** True when the tank was filled to the brim; needed for km/l maths. */
  full: boolean;
  station?: string;
}

export type ExpenseCategory =
  | 'fuel'
  | 'service'
  | 'insurance'
  | 'toll'
  | 'parking'
  | 'wash'
  | 'repair'
  | 'accessories'
  | 'other';

export interface Expense {
  id: string;
  ts: number;
  category: Exclude<ExpenseCategory, 'fuel'>;
  amountPaise: Paise;
  note?: string;
}

export type ReminderKind = 'insurance' | 'puc' | 'warranty' | 'service' | 'custom';

export interface Reminder {
  id: string;
  kind: ReminderKind;
  title: string;
  /** Due date, epoch ms. */
  dueTs?: number;
  /** Due odometer reading, km. */
  dueKm?: number;
  source: SourceId;
}
