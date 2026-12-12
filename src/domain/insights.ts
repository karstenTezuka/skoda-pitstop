/**
 * Derived insights over trip and fill history. All pure functions, so they're
 * unit-tested without a device. Nothing here fetches or stores.
 */
import { tripFuelL } from './fuel';
import type { Paise } from './money';
import { startOfDay, startOfMonth, startOfWeek, summarizeTrips, tripsBetween, type TripSummary } from './trips';
import type { FuelFill, Trip } from '@/model/types';

const DAY = 24 * 60 * 60 * 1000;

// --- routes ----------------------------------------------------------------

export interface FrequentRoute {
  from: string;
  to: string;
  count: number;
  totalKm: number;
  /** Mean moving+idle seconds across these trips. */
  avgDurationS: number;
}

function placeKey(label: string | undefined, lat: number, lon: number): string {
  // Prefer a human label; otherwise bucket coordinates to ~1 km so near points group.
  if (label) return label;
  return `${lat.toFixed(2)},${lon.toFixed(2)}`;
}

/** Most-driven start→end pairs, most frequent first. */
export function frequentRoutes(trips: Trip[], limit = 5): FrequentRoute[] {
  const map = new Map<string, FrequentRoute>();
  for (const t of trips) {
    const from = placeKey(t.start.label, t.start.lat, t.start.lon);
    const to = placeKey(t.end.label, t.end.lat, t.end.lon);
    const key = `${from}→${to}`;
    const cur = map.get(key);
    const durationS = t.drivingS + t.idleS;
    if (cur) {
      cur.count += 1;
      cur.totalKm += t.distanceKm;
      cur.avgDurationS = (cur.avgDurationS * (cur.count - 1) + durationS) / cur.count;
    } else {
      map.set(key, { from, to, count: 1, totalKm: t.distanceKm, avgDurationS: durationS });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count).slice(0, limit);
}

// --- weekly rhythm ---------------------------------------------------------

export interface DayOfWeekStat {
  /** 0 = Sunday … 6 = Saturday. */
  dow: number;
  trips: number;
  km: number;
}

/** Distance and trip count by weekday, Sunday-first. */
export function byDayOfWeek(trips: Trip[]): DayOfWeekStat[] {
  const stats: DayOfWeekStat[] = Array.from({ length: 7 }, (_, dow) => ({ dow, trips: 0, km: 0 }));
  for (const t of trips) {
    const dow = new Date(t.startTs).getDay();
    stats[dow].trips += 1;
    stats[dow].km += t.distanceKm;
  }
  return stats;
}

export function busiestDay(trips: Trip[]): DayOfWeekStat | null {
  const stats = byDayOfWeek(trips).filter((s) => s.trips > 0);
  if (stats.length === 0) return null;
  return stats.reduce((best, s) => (s.km > best.km ? s : best));
}

// --- economy trend ---------------------------------------------------------

export interface EconomyPoint {
  /** Start of the week, epoch ms. */
  weekTs: number;
  kmPerL: number;
}

/**
 * Weekly km/l from trip fuel deltas, oldest first. A week is included only when
 * it has enough measured fuel use to be meaningful (default ≥ 1 L, ≥ 15 km).
 */
export function weeklyEconomy(trips: Trip[], tankL: number, minKm = 15, minL = 1): EconomyPoint[] {
  const weeks = new Map<number, { km: number; l: number }>();
  for (const t of trips) {
    const used = tripFuelL(t, tankL);
    if (used == null) continue;
    const wk = startOfWeek(t.startTs);
    const cur = weeks.get(wk) ?? { km: 0, l: 0 };
    cur.km += t.distanceKm;
    cur.l += used;
    weeks.set(wk, cur);
  }
  return [...weeks.entries()]
    .filter(([, v]) => v.km >= minKm && v.l >= minL)
    .sort(([a], [b]) => a - b)
    .map(([weekTs, v]) => ({ weekTs, kmPerL: v.km / v.l }));
}

/** Negative = economy worsening (fewer km/l recently); null if too little data. */
export function economyTrend(points: EconomyPoint[]): number | null {
  if (points.length < 2) return null;
  const recent = points.slice(-4);
  return recent[recent.length - 1].kmPerL - recent[0].kmPerL;
}

// --- fuel price trend ------------------------------------------------------

export interface PricePoint {
  ts: number;
  pricePaise: Paise;
}

/** Price per litre paid at each full/partial fill, oldest first. */
export function fuelPriceHistory(fills: FuelFill[]): PricePoint[] {
  return fills
    .filter((f) => f.litres > 0)
    .map((f) => ({ ts: f.ts, pricePaise: Math.round(f.amountPaise / f.litres) }))
    .sort((a, b) => a.ts - b.ts);
}

// --- commute ---------------------------------------------------------------

/**
 * Average duration of the single most-frequent route (the likely commute),
 * plus how it splits across the chosen window. Null when no route repeats.
 */
export function commuteSummary(trips: Trip[]): { route: FrequentRoute; perWeek: number } | null {
  const routes = frequentRoutes(trips, 1);
  if (routes.length === 0 || routes[0].count < 3) return null;
  const route = routes[0];
  const spanDays = Math.max(1, (maxTs(trips) - minTs(trips)) / DAY);
  return { route, perWeek: (route.count / spanDays) * 7 };
}

function minTs(trips: Trip[]): number {
  return trips.reduce((m, t) => Math.min(m, t.startTs), Number.POSITIVE_INFINITY);
}
function maxTs(trips: Trip[]): number {
  return trips.reduce((m, t) => Math.max(m, t.startTs), 0);
}

// --- monthly rollup --------------------------------------------------------

export interface MonthlyTotals {
  monthTs: number;
  trips: number;
  km: number;
}

export function monthlyDistance(trips: Trip[]): MonthlyTotals[] {
  const map = new Map<number, MonthlyTotals>();
  for (const t of trips) {
    const m = startOfMonth(t.startTs);
    const cur = map.get(m) ?? { monthTs: m, trips: 0, km: 0 };
    cur.trips += 1;
    cur.km += t.distanceKm;
    map.set(m, cur);
  }
  return [...map.values()].sort((a, b) => a.monthTs - b.monthTs);
}

// --- period comparison -----------------------------------------------------

export type PeriodUnit = 'week' | 'month';

export interface PeriodComparison {
  unit: PeriodUnit;
  current: TripSummary;
  /** The previous period up to the same point (e.g. Mon–Wed last week when it's Wednesday). */
  previous: TripSummary;
  currentFrom: number;
  previousFrom: number;
  previousTo: number;
  /** Week only: km per weekday, Monday first, for this week and last week (whole days). */
  days: { dayTs: number; current: number; previous: number }[];
}

function addMonths(ts: number, months: number): number {
  const d = new Date(ts);
  d.setMonth(d.getMonth() + months);
  return d.getTime();
}

/**
 * This week (or month) so far against the same stretch of the previous one,
 * so a Wednesday isn't compared with a whole week.
 */
export function comparePeriods(trips: Trip[], now: number, unit: PeriodUnit): PeriodComparison {
  const currentFrom = unit === 'week' ? startOfWeek(now) : startOfMonth(now);
  const previousFrom = unit === 'week' ? currentFrom - 7 * DAY : addMonths(currentFrom, -1);
  // A long month's tail has no counterpart in a shorter one; stop at its end.
  const previousTo = Math.min(previousFrom + (now - currentFrom), currentFrom);
  const days: PeriodComparison['days'] = [];
  if (unit === 'week') {
    for (let i = 0; i < 7; i++) {
      const dayTs = startOfDay(currentFrom + i * DAY + 12 * 60 * 60 * 1000);
      const prevTs = startOfDay(previousFrom + i * DAY + 12 * 60 * 60 * 1000);
      const km = (from: number) => tripsBetween(trips, from, startOfDay(from + 36 * 60 * 60 * 1000)).reduce((s, t) => s + t.distanceKm, 0);
      days.push({ dayTs, current: dayTs <= now ? km(dayTs) : 0, previous: km(prevTs) });
    }
  }
  return {
    unit,
    current: summarizeTrips(tripsBetween(trips, currentFrom, now + 1)),
    previous: summarizeTrips(tripsBetween(trips, previousFrom, previousTo + 1)),
    currentFrom,
    previousFrom,
    previousTo,
    days,
  };
}

/** Sum of all driving events in a summary. */
export function drivingEventTotal(s: TripSummary): number {
  return s.suddenBrakes + s.suddenAccels + s.speedings + s.sharpTurns;
}

export { startOfDay };
