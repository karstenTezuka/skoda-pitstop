import { DRIVING_EVENT_TYPES, type CarEvent, type CarEventType, type Trip, type TripPurpose } from '@/model/types';

export type TripFilter = 'all' | TripPurpose;

/**
 * Some eSIM trips come without a start point. A car starts where it last parked, so a missing start is
 * filled from the previous trip's end (by time). Trips that already have a start are left alone.
 */
export function fillMissingStarts(trips: Trip[]): Trip[] {
  const known = (p: { lat: number; lon: number }) => p.lat !== 0 || p.lon !== 0;
  const byStart = [...trips].sort((a, b) => a.startTs - b.startTs);
  const filled = new Map<string, Trip>();
  let lastEnd: Trip['end'] | null = null;
  for (const t of byStart) {
    if (!known(t.start) && lastEnd) filled.set(t.id, { ...t, start: { ...lastEnd } });
    if (known(t.end)) lastEnd = t.end;
  }
  return filled.size === 0 ? trips : trips.map((t) => filled.get(t.id) ?? t);
}

/** The owner's own tag first, then the tag stored on the car's account, else personal. */
export function purposeOf(t: Trip, purposes: Record<string, TripPurpose>): TripPurpose {
  return purposes[t.id] ?? t.serverPurpose ?? 'personal';
}

export function filterByPurpose(trips: Trip[], purposes: Record<string, TripPurpose>, filter: TripFilter): Trip[] {
  if (filter === 'all') return trips;
  return trips.filter((t) => purposeOf(t, purposes) === filter);
}

export interface TripSummary {
  count: number;
  distanceKm: number;
  drivingS: number;
  idleS: number;
  maxSpeedKmh: number;
  suddenBrakes: number;
  suddenAccels: number;
  speedings: number;
  sharpTurns: number;
  /** Distance-weighted mean of driver scores; null when no trip has a score. */
  avgScore: number | null;
}

export function summarizeTrips(trips: Trip[]): TripSummary {
  let distanceKm = 0;
  let drivingS = 0;
  let idleS = 0;
  let maxSpeedKmh = 0;
  let suddenBrakes = 0;
  let suddenAccels = 0;
  let speedings = 0;
  let sharpTurns = 0;
  let scoreWeighted = 0;
  let scoreKm = 0;
  for (const t of trips) {
    distanceKm += t.distanceKm;
    drivingS += t.drivingS;
    idleS += t.idleS;
    maxSpeedKmh = Math.max(maxSpeedKmh, t.maxSpeedKmh);
    suddenBrakes += t.suddenBrakes;
    suddenAccels += t.suddenAccels ?? 0;
    speedings += t.speedings ?? 0;
    sharpTurns += t.sharpTurns ?? 0;
    if (t.driverScore != null && t.distanceKm > 0) {
      scoreWeighted += t.driverScore * t.distanceKm;
      scoreKm += t.distanceKm;
    }
  }
  return {
    count: trips.length,
    distanceKm,
    drivingS,
    idleS,
    maxSpeedKmh,
    suddenBrakes,
    suddenAccels,
    speedings,
    sharpTurns,
    avgScore: scoreKm > 0 ? scoreWeighted / scoreKm : null,
  };
}

/** "Home → Office"; just "Trip" in privacy mode. */
export function routeLabel(t: Trip, privacy: boolean): string {
  if (privacy) return 'Trip';
  return `${t.start.label ?? 'Start'} → ${t.end.label ?? 'End'}`;
}

/** Driving events (speeding, braking, …) logged during the trip, oldest first. */
export function tripEvents(t: Trip, events: CarEvent[]): CarEvent[] {
  const driving: readonly CarEventType[] = DRIVING_EVENT_TYPES;
  return events
    .filter((e) => e.ts >= t.startTs && e.ts <= t.endTs && driving.includes(e.type))
    .sort((a, b) => a.ts - b.ts);
}

export function tripsBetween(trips: Trip[], fromTs: number, toTs: number): Trip[] {
  return trips.filter((t) => t.startTs >= fromTs && t.startTs < toTs);
}

export interface TripDay {
  /** Local midnight of the day, epoch ms. */
  dayTs: number;
  trips: Trip[];
  distanceKm: number;
}

/** Groups trips by local calendar day, newest day first, newest trip first. */
export function groupTripsByDay(trips: Trip[]): TripDay[] {
  const byDay = new Map<number, Trip[]>();
  for (const t of trips) {
    const day = startOfDay(t.startTs);
    const list = byDay.get(day);
    if (list) list.push(t);
    else byDay.set(day, [t]);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => b - a)
    .map(([dayTs, list]) => {
      const sorted = list.sort((a, b) => b.startTs - a.startTs);
      return { dayTs, trips: sorted, distanceKm: sorted.reduce((s, t) => s + t.distanceKm, 0) };
    });
}

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Monday 00:00 local of the week containing `ts`. */
export function startOfWeek(ts: number): number {
  const d = new Date(startOfDay(ts));
  const mondayOffset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - mondayOffset);
  return d.getTime();
}

export function startOfMonth(ts: number): number {
  const d = new Date(startOfDay(ts));
  d.setDate(1);
  return d.getTime();
}

/** Daily distance for the last `days` days, oldest first (for bar charts). */
export function dailyDistance(trips: Trip[], now: number, days: number): { dayTs: number; km: number }[] {
  const today = startOfDay(now);
  const out: { dayTs: number; km: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    out.push({ dayTs: d.getTime(), km: 0 });
  }
  const index = new Map(out.map((o, i) => [o.dayTs, i]));
  for (const t of trips) {
    const i = index.get(startOfDay(t.startTs));
    if (i != null) out[i].km += t.distanceKm;
  }
  return out;
}

/** Daily distance for Monday to Sunday of the week containing `now` (days after today are 0). */
export function weekDailyDistance(trips: Trip[], now: number): { dayTs: number; km: number }[] {
  const sunday = new Date(startOfWeek(now));
  sunday.setDate(sunday.getDate() + 6);
  return dailyDistance(trips, sunday.getTime(), 7);
}
