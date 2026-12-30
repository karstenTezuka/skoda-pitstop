/**
 * VW cloud JSON → app model.
 * units marked "unverified" are confirmed against a real account in M1 (plan §2, C1).
 * Readers are forgiving about missing fields; a wrong overall shape throws CloudError('unexpected').
 */
import type { CabinStatus, CarEvent, CarEventType, GeoPoint, Parking, Telemetry, Trip, TripPurpose, VehicleProfile } from '@/model/types';

import { parseEngine, parseTransmission } from '@/domain/vehicle';

import { CloudError } from './errors';
import type { Json } from './http';

// --- defensive readers -----------------------------------------------------

function obj(v: unknown): Json | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : null;
}

function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

function num(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return null;
}

function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() !== '' ? v : null;
}

function bool(v: unknown): boolean | null {
  if (typeof v === 'boolean') return v;
  if (v === 'true' || v === 1) return true;
  if (v === 'false' || v === 0) return false;
  return null;
}

/** `{ "value": x }` wrapper used by telemetry and trip metrics. */
function valueOf(v: unknown): unknown {
  return obj(v)?.value;
}

/** Epoch seconds or milliseconds → milliseconds. */
export function toMs(v: unknown): number | null {
  const n = num(v);
  if (n != null && n > 0) return n < 1e12 ? n * 1000 : n;
  const s = str(v);
  if (s) {
    const parsed = Date.parse(s);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

function point(v: unknown): GeoPoint | undefined {
  const o = obj(v);
  // The in-built (eSIM) API wraps lat/lon as single-element arrays, e.g. "latitude": [13.04].
  const lat = num(unwrap(o?.latitude));
  const lon = num(unwrap(o?.longitude));
  return lat != null && lon != null && (lat !== 0 || lon !== 0) ? { lat, lon } : undefined;
}

/** First element of a single-value array, else the value itself. */
function unwrap(v: unknown): unknown {
  return Array.isArray(v) ? v[0] : v;
}

/**
 * Dates in the profile come in unknown formats: ISO, "dd-MM-yyyy", "dd/MM/yyyy",
 * or epoch. Day-first is assumed for slashed/dashed dates (Indian convention).
 */
export function parseLooseDate(v: unknown): number | null {
  const s = str(v);
  if (!s) return toMs(v);
  const dmy = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(s.trim());
  if (dmy) {
    const [, d, m, y] = dmy;
    const date = new Date(Number(y), Number(m) - 1, Number(d));
    return Number.isNaN(date.getTime()) ? null : date.getTime();
  }
  return toMs(s);
}

// --- telemetry -------------------------------------------------------------

export function mapTelemetry(body: Json, fetchedAt: number): Telemetry {
  const t = obj(body.telemetry);
  if (!t) throw new CloudError('unexpected', 'Telemetry response has no "telemetry" object');
  // The in-built (eSIM) API uses -9999 (and similar large negatives) as "no reading"; treat those as null.
  const n = (k: string) => {
    const v = num(valueOf(t[k]));
    return v == null || v <= -9990 ? null : v;
  };
  const device = obj(arr(body.devices)[0]);
  const engine = str(t.engine);
  // Dongle cars report signal per device; in-built (eSIM) cars send `devices: null` and a top-level netSignal.
  const signal = num(device?.netSignal) ?? num(body.netSignal);
  return {
    ts: toMs(t.timestamp) ?? toMs(body.timestamp) ?? fetchedAt,
    source: 'cloud',
    engineOn: engine ? engine.toUpperCase() === 'ON' : (n('EngineSpeed') ?? 0) > 0,
    fuelPct: n('FuelLevel'),
    odometerKm: n('Odometer'),
    speedKmh: n('Speed'),
    rpm: n('EngineSpeed'),
    coolantC: n('CoolantTemperature'),
    intakeAirC: n('IntakeAirTemperature'),
    engineLoadPct: n('EngineLoad'),
    batteryV: n('ControlModuleVoltage'),
    milOn: bool(valueOf(t.IsMILOn)),
    distanceWithMilKm: n('DistanceWithMIL'),
    distanceSinceDtcClearKm: n('DistanceSinceDTCClear'),
    signalBars: toBars(signal),
    ...cabinOf(t, n),
  };
}

/**
 * Doors, climate, gear and the theft/impact flags. Only in-built (eSIM) cars send these; dongle cars
 * don't, so `cabin` is left out entirely when none of them are present.
 * Door fields: 0 = closed, 1 = open (unverified beyond "all 0 while parked and locked").
 */
function cabinOf(t: Json, n: (k: string) => number | null): { cabin?: CabinStatus } {
  const has = ['DoorStatusDriver', 'AmbientTemp', 'ACsetTemp', 'Stolenvehicle', 'ImpactStatus', 'GearPosition'].some((k) => k in t);
  if (!has) return {};
  const open = (k: string): boolean | null => {
    const v = n(k);
    return v == null ? null : v !== 0;
  };
  const flag = (k: string): string | null => str(valueOf(t[k]))?.toLowerCase() ?? null;
  const ac = n('AcStatus');
  return {
    cabin: {
      doors: {
        driver: open('DoorStatusDriver'),
        passenger: open('DoorStatusPassanger'),
        rearLeft: open('DoorStatusDriverRear'),
        rearRight: open('DoorStatusPassangerRear'),
        boot: open('DoorStatusTrunk'),
        bonnet: open('DoorStatusBonnet'),
      },
      ambientC: n('AmbientTemp'),
      acSetC: n('ACsetTemp'),
      acOn: ac == null ? null : ac !== 0,
      blower: n('BlowerSpeed'),
      gear: n('GearPosition'),
      theft: flag('Stolenvehicle'),
      impact: flag('ImpactStatus'),
    },
  };
}

/**
 * Device netSignal is a 0–31 scale (seen on the real Bosch dongle, e.g. 31 = full),
 * matching the GSM RSSI convention. Map it to 0–5 bars. Already-small values
 * (0–5) are treated as bars directly.
 */
export function toBars(signal: number | null): number | null {
  if (signal == null) return null;
  if (signal <= 5) return Math.max(0, Math.round(signal));
  if (signal >= 31) return 5;
  return Math.max(1, Math.min(5, Math.round((signal / 31) * 5)));
}

// --- live feed ---------------------------------------------------------------

export interface LivePosition extends GeoPoint {
  ts: number;
  speedKmh: number | null;
  /** Degrees clockwise from north. */
  heading: number | null;
}

export interface LiveStatus {
  telemetry: Telemetry | null;
  position: LivePosition | null;
}

/**
 * A `carStatus` push from the live hub: the same shape as GET /car/{id} plus a
 * `location` (read forgivingly, since it isn't verified yet).
 */
export function mapLiveStatus(body: unknown, receivedAt: number): LiveStatus {
  const b = obj(body);
  if (!b) return { telemetry: null, position: null };
  let telemetry: Telemetry | null = null;
  try {
    telemetry = mapTelemetry(b, receivedAt);
  } catch {
    // Location-only pushes carry no telemetry object.
  }
  const loc = obj(b.location) ?? obj(obj(b.telemetry)?.location);
  const p = point(loc);
  const position = p
    ? {
        ...p,
        ts: toMs(loc?.timestamp) ?? telemetry?.ts ?? receivedAt,
        speedKmh: num(loc?.speed) ?? telemetry?.speedKmh ?? null,
        heading: num(loc?.heading),
      }
    : null;
  return { telemetry, position };
}

// --- trips -----------------------------------------------------------------

export function mapTrips(body: Json, inbuilt = false): Trip[] {
  if (!Array.isArray(body.trips)) {
    const msg = str(body.message);
    // The eSIM API returns a "no trips / none for this range" message instead of an empty array; that's not an error.
    if (msg && /no trips|not? (found|available)|no data/i.test(msg)) return [];
    if (msg) throw new CloudError('rejected', msg);
    throw new CloudError('unexpected', 'Trips response has no "trips" array');
  }
  const out: Trip[] = [];
  for (const raw of body.trips) {
    const t = obj(raw);
    if (!t) continue;
    const startTs = toMs(t.startTime);
    const endTs = toMs(t.endTime);
    if (startTs == null || endTs == null) continue;
    const startOdo = num(valueOf(t.startOdometer));
    const endOdo = num(valueOf(t.endOdometer));
    const rawDist = num(t.distance);
    // Cerence sends distance in metres; the in-built (eSIM) API sends kilometres. Fall back to the odometer delta.
    const distanceKm =
      rawDist != null && rawDist > 0
        ? inbuilt
          ? rawDist
          : rawDist / 1000
        : startOdo != null && endOdo != null
          ? Math.max(0, endOdo - startOdo)
          : 0;
    const start = point(t.startLocation);
    const end = point(t.endLocation);
    // Cerence: drivingTime/idleTime in minutes. In-built (eSIM): in SECONDS. Normalise to seconds.
    const timeScale = inbuilt ? 1 : 60;
    const drivingRaw = num(t.drivingTime);
    const idleS = (num(t.idleTime) ?? 0) * timeScale;
    const drivingS = drivingRaw != null ? drivingRaw * timeScale : Math.max(0, (endTs - startTs) / 1000 - idleS);
    out.push({
      id: str(t.id) ?? `t${startTs}`,
      source: 'cloud',
      startTs,
      endTs,
      distanceKm,
      driverScore: num(t.driverScore),
      // The eSIM service sends speeds with many decimals; whole km/h is what's shown and stored.
      maxSpeedKmh: Math.round(num(t.maxSpeed) ?? 0),
      avgSpeedKmh: Math.round(num(t.speed) ?? 0),
      idleS,
      drivingS,
      startOdometerKm: startOdo,
      endOdometerKm: endOdo,
      startFuelPct: num(valueOf(t.startFuelLevel)),
      endFuelPct: num(valueOf(t.endFuelLevel)),
      ...eventCounts(obj(t.eventCount)),
      start: start ?? { lat: 0, lon: 0 },
      end: end ?? { lat: 0, lon: 0 },
      ...purposeFromTags(t.tags),
    });
  }
  return out.sort((a, b) => a.startTs - b.startTs);
}

/**
 * Trip `eventCount` keys aren't documented ("sudden brake" is the only one seen so far),
 * so match them loosely. Kinds the response doesn't mention stay null (unknown).
 */
/** The eSIM service tags each trip "Personal" or "Business"; anything else is left unset. */
function purposeFromTags(tags: unknown): { serverPurpose?: TripPurpose } {
  const list = arr(tags).map((x) => str(x)?.toLowerCase());
  if (list.includes('business')) return { serverPurpose: 'business' };
  if (list.includes('personal')) return { serverPurpose: 'personal' };
  return {};
}

/**
 * A trip's recorded GPS path, from GET /trip/{id} on the eSIM service. `itinerary` is a list of
 * segments, each with parallel latitude/longitude arrays. Empty when the trip has no path.
 */
export function mapItinerary(body: Json): GeoPoint[] {
  const out: GeoPoint[] = [];
  for (const raw of arr(body.itinerary)) {
    const seg = obj(raw);
    const lats = arr(seg?.latitude);
    const lons = arr(seg?.longitude);
    for (let i = 0; i < Math.min(lats.length, lons.length); i++) {
      const lat = num(lats[i]);
      const lon = num(lons[i]);
      if (lat != null && lon != null && (lat !== 0 || lon !== 0)) out.push({ lat, lon });
    }
  }
  return out;
}

export function eventCounts(counts: Json | null): Pick<Trip, 'suddenBrakes' | 'suddenAccels' | 'speedings' | 'sharpTurns'> {
  const out = { suddenBrakes: 0, suddenAccels: null as number | null, speedings: null as number | null, sharpTurns: null as number | null };
  for (const [key, raw] of Object.entries(counts ?? {})) {
    const n = num(raw);
    if (n == null) continue;
    const type = classifyEventName(key);
    if (type === 'sudden_brake') out.suddenBrakes += n;
    else if (type === 'sudden_accel') out.suddenAccels = (out.suddenAccels ?? 0) + n;
    else if (type === 'speeding') out.speedings = (out.speedings ?? 0) + n;
    else if (type === 'sharp_turn') out.sharpTurns = (out.sharpTurns ?? 0) + n;
  }
  return out;
}

// --- events ----------------------------------------------------------------

function titleCase(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

/** Alert names as the official app lists them, matched loosely; first match wins. */
const EVENT_PATTERNS: [RegExp, CarEventType, string][] = [
  [/normal\s*speed/, 'alarm', 'Back to normal speed'],
  [/(sudden|harsh|hard)\s*brak/, 'sudden_brake', 'Sudden brake'],
  [/(sudden|harsh|rapid)\s*acc/, 'sudden_accel', 'Sudden acceleration'],
  [/(sharp|harsh)\s*(turn|corner)|cornering/, 'sharp_turn', 'Sharp turn'],
  [/speed\s*limit/, 'speeding', 'Over the speed limit'],
  [/over\s*speed|speeding|speed\s*alert/, 'speeding', 'Speeding'],
  [/idl/, 'idle', 'Idling'],
  [/low\s*fuel/, 'low_fuel', 'Low fuel'],
  [/low\s*batt|battery/, 'low_battery', 'Low battery'],
  [/tow/, 'tow', 'Car being towed'],
  [/anti\s*-?\s*theft|vibration/, 'impact', 'Anti-theft alarm'],
  [/impact|crash|collision|disturb/, 'impact', 'Impact detected'],
  [/dongle|device\s*(removed|unplug)|unplug|tamper/, 'dongle_removed', 'Telematics device removed'],
  [/geo\s*-?\s*fence/, 'geofence', 'Geofence'],
  [/time\s*-?\s*fence/, 'timefence', 'Time fence'],
  [/route\s*dev/, 'route_deviation', 'Route deviation'],
  [/maint|service/, 'maintenance', 'Maintenance due'],
  [/insur/, 'insurance', 'Insurance'],
];

function matchEvent(name: string): { type: CarEventType; title: string } | null {
  const s = name.toLowerCase().replace(/[_-]+/g, ' ');
  const hit = EVENT_PATTERNS.find(([re]) => re.test(s));
  return hit ? { type: hit[1], title: hit[2] } : null;
}

/** Maps a cloud event name or eventCount key to our type; null when unrecognised. */
export function classifyEventName(name: string): CarEventType | null {
  return matchEvent(name)?.type ?? null;
}

export function mapEvents(body: Json): CarEvent[] {
  const out: CarEvent[] = [];
  for (const raw of arr(body.events)) {
    const e = obj(raw);
    if (!e) continue;
    // The in-built (eSIM) feed stamps every event with the query time at the top level; the event's real
    // time is on its location. Prefer the location timestamp when it's present.
    const locTs = toMs(obj(e.location)?.timestamp);
    const ts = locTs ?? toMs(e.timestamp);
    if (ts == null) continue;
    const kind = str(e.type) ?? '';
    const name = str(e.name) ?? str(e.code) ?? str(e.event) ?? 'Alert';
    let type: CarEventType = 'alarm';
    let title = titleCase(name);
    if (kind === 'engine') {
      const on = str(e.event) === 'on';
      type = on ? 'engine_on' : 'engine_off';
      title = on ? 'Engine on' : 'Engine off';
    } else if (kind === 'fence') {
      // Seen on the real service: type "fence", event "entry" / "exit" (fences set in the official app).
      type = 'geofence';
      title = str(e.event) === 'entry' ? 'Entered geofence' : 'Left geofence';
    } else {
      const hit = matchEvent(name) ?? matchEvent(kind);
      if (hit) ({ type, title } = hit);
    }
    // Speed-limit events carry the speed driven and the road's limit.
    const actual = num(e.actualSpeed);
    const limit = num(e.speedLimit);
    const detail =
      actual != null && limit != null ? `${Math.round(actual)} km/h in a ${Math.round(limit)} km/h zone` : undefined;
    out.push({ id: str(e.id) ?? `e${ts}`, ts, type, title, ...(detail ? { detail } : {}), location: point(e.location) });
  }
  return out.sort((a, b) => b.ts - a.ts);
}

/** Last parking spot = newest engine-off event that has coordinates. */
export function parkingFromEvents(events: CarEvent[]): Parking | null {
  const off = events.filter((e) => e.type === 'engine_off' && e.location).sort((a, b) => b.ts - a.ts)[0];
  return off?.location ? { location: { ...off.location }, since: off.ts, source: 'cloud' } : null;
}

// --- profile ---------------------------------------------------------------

export interface UserInfo {
  profile: VehicleProfile;
  vin: string | null;
  /** Encrypted or plain telematics phone, still to be decoded by the caller. */
  telematicsMobileRaw: string | null;
}

export function mapUserInfo(body: Json): UserInfo {
  const v = obj(arr(body.vehicle)[0]);
  if (!v) throw new CloudError('unexpected', 'User info has no vehicle');
  const vin = str(v.vinNo) ?? str(v.vin);
  const model = str(v.model) ?? str(v.telematics_Model) ?? 'Skoda';
  const variant = str(v.variant) ?? str(v.telematics_Variant) ?? '';
  const transmission = parseTransmission(variant);
  return {
    vin,
    telematicsMobileRaw: str(v.telematicsMobileNo),
    profile: {
      model,
      variant,
      engine: str(v.engine) ?? parseEngine(`${model} ${variant}`),
      gearbox: transmission === 'manual' ? 'Manual' : transmission === 'automatic' ? 'Automatic' : transmission === 'dsg' ? 'DSG' : '',
      colour: str(v.color) ?? '',
      // Dongle cars fill telematics_RegistrationNumber; eSIM cars carry it in the plain vehicle fields.
      regNo: str(v.telematics_RegistrationNumber) ?? str(v.registrationNo) ?? str(v.registrationNumber) ?? str(v.vehicleNO) ?? '',
      vin: vin ?? '',
      connectedSince: null,
      insuranceExpiry: parseLooseDate(v.insuranceExpireDate),
      pucExpiry: parseLooseDate(v.puc_ExpireDate),
      warrantyEnd: parseLooseDate(v.standardWarrantyEndDate),
      servicePlanEnd: parseLooseDate(v.serviceEndDate),
    },
  };
}

// --- tokens ----------------------------------------------------------------

export function teleTokenFrom(body: Json): { token: string | null; createdAt: number | null } {
  const nested = str(obj(obj(body.loginInfo)?.tokenInfo)?.accessToken);
  return {
    token: nested ?? str(body.accessToken),
    createdAt: parseLooseDate(obj(body.userInfo)?.createDate),
  };
}

export function carIdFrom(body: Json): string | null {
  const car = obj(arr(body.cars)[0]);
  return str(car?._id) ?? str(car?.id);
}
