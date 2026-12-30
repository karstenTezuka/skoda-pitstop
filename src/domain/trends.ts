/**
 * Day-wise (or week-wise, month-wise) trends built from data the app already has: trips and the
 * owner's logbook. Each bucket is one point on a chart. Buckets get wider as the range grows, so a
 * chart keeps a readable number of points.
 */
import type { Expense, FuelFill, Trip } from '@/model/types';

import { aggregateKmPerL } from './fuel';
import { startOfDay, summarizeTrips } from './trips';

export type TrendRange = 'week' | 'month' | 'quarter' | 'all';
export type TrendKind = 'km' | 'kmpl' | 'score' | 'events' | 'idle' | 'spend';

export interface TrendPoint {
  /** Start of the bucket. */
  ts: number;
  /** Null when the bucket has nothing to show (no driving, too little to measure). */
  value: number | null;
}

export interface TrendSpec {
  title: string;
  unit: string;
  /** Bars for totals (km, money); a line for rates and averages. */
  chart: 'bar' | 'line';
  /** Fixed y range for scores and percentages; otherwise from the data. */
  max?: number;
  decimals: number;
  /** For the summary: higher is better (score, km/l) or lower is better (events, idle). */
  better: 'higher' | 'lower' | null;
  caption: string;
}

export const TRENDS: Record<TrendKind, TrendSpec> = {
  km: { title: 'Distance', unit: 'km', chart: 'bar', decimals: 0, better: null, caption: 'Kilometres driven, from the car’s odometer on each trip.' },
  kmpl: {
    title: 'Economy',
    unit: 'km/l',
    chart: 'line',
    decimals: 1,
    better: 'higher',
    caption: 'Distance ÷ fuel used, from the fuel level at each trip’s start and end. Fill-ups are left out. Needs about 20 km of driving to show.',
  },
  score: { title: 'Driving score', unit: '/100', chart: 'line', max: 100, decimals: 0, better: 'higher', caption: 'The car’s driver score for each trip, weighted by distance.' },
  events: {
    title: 'Driving events',
    unit: 'per 100 km',
    chart: 'line',
    decimals: 1,
    better: 'lower',
    caption: 'Sudden braking, sudden acceleration, speeding and sharp turns, per 100 km driven.',
  },
  idle: { title: 'Idling', unit: '%', chart: 'line', max: 100, decimals: 0, better: 'lower', caption: 'Share of engine-on time spent standing still.' },
  spend: { title: 'Spending', unit: '₹', chart: 'bar', decimals: 0, better: null, caption: 'Fill-ups and expenses from your logbook.' },
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** [from, to) for a range ending now; `all` starts at the first data point. */
export function trendWindow(range: TrendRange, now: number, first: number | null): [number, number] {
  const to = startOfDay(now) + DAY_MS;
  if (range === 'week') return [to - 7 * DAY_MS, to];
  if (range === 'month') return [to - 30 * DAY_MS, to];
  if (range === 'quarter') return [to - 91 * DAY_MS, to];
  return [first != null ? Math.min(startOfDay(first), to - 30 * DAY_MS) : to - 30 * DAY_MS, to];
}

/** Bucket size: daily up to a month, weekly to six months, then monthly. Spending is never daily past a week. */
export function bucketDays(range: TrendRange, from: number, to: number, kind: TrendKind): number {
  const days = Math.round((to - from) / DAY_MS);
  if (kind === 'spend') return days <= 7 ? 1 : days <= 31 ? 7 : 30;
  if (days <= 31) return 1;
  if (days <= 183) return 7;
  return 30;
}

export interface TrendInput {
  trips: Trip[];
  fills: FuelFill[];
  expenses: Expense[];
  tankL: number;
}

/** Shift a [from, to) window back by `steps` of its own length. */
export function shiftWindow([from, to]: [number, number], steps: number): [number, number] {
  const len = to - from;
  return [from - steps * len, to - steps * len];
}

export function trendSeries(kind: TrendKind, input: TrendInput, from: number, to: number, bucket: number): TrendPoint[] {
  const out: TrendPoint[] = [];
  const size = bucket * DAY_MS;
  for (let start = from; start < to; start += size) {
    const end = Math.min(start + size, to);
    out.push({ ts: start, value: bucketValue(kind, input, start, end, bucket) });
  }
  return out;
}

function bucketValue(kind: TrendKind, { trips, fills, expenses, tankL }: TrendInput, from: number, to: number, bucket: number): number | null {
  if (kind === 'spend') {
    const total =
      fills.filter((f) => f.ts >= from && f.ts < to).reduce((s, f) => s + f.amountPaise, 0) +
      expenses.filter((e) => e.ts >= from && e.ts < to).reduce((s, e) => s + e.amountPaise, 0);
    return total / 100;
  }
  const inside = trips.filter((t) => t.startTs >= from && t.startTs < to);
  const sum = summarizeTrips(inside);
  if (kind === 'km') return sum.distanceKm;
  if (sum.distanceKm <= 0) return null;
  if (kind === 'kmpl') return aggregateKmPerL(inside, tankL, Math.min(20 * bucket, 100));
  if (kind === 'score') return sum.avgScore;
  if (kind === 'events') {
    if (sum.distanceKm < 5) return null;
    return ((sum.suddenBrakes + sum.suddenAccels + sum.speedings + sum.sharpTurns) / sum.distanceKm) * 100;
  }
  const engine = sum.drivingS + sum.idleS;
  return engine > 0 ? (sum.idleS / engine) * 100 : null;
}

/** The figure over the whole window, the same way each bucket is worked out. */
export function trendTotal(kind: TrendKind, input: TrendInput, from: number, to: number): number | null {
  return bucketValue(kind, input, from, to, Math.max(1, Math.round((to - from) / DAY_MS)));
}

/** Earliest timestamp the trend could start from. */
export function trendFirst(kind: TrendKind, { trips, fills, expenses }: TrendInput): number | null {
  const ts = kind === 'spend' ? [...fills.map((f) => f.ts), ...expenses.map((e) => e.ts)] : trips.map((t) => t.startTs);
  return ts.length ? Math.min(...ts) : null;
}

/** Average km a day over the last `days` days, for projecting km-based due dates. */
export function kmPerDay(trips: Trip[], now: number, days = 30): number | null {
  const from = now - days * DAY_MS;
  const inside = trips.filter((t) => t.startTs >= from && t.startTs <= now);
  if (!inside.length) return null;
  const first = Math.min(...inside.map((t) => t.startTs));
  const span = Math.max(7, (now - first) / DAY_MS);
  const km = inside.reduce((s, t) => s + t.distanceKm, 0);
  return km > 0 ? km / span : null;
}
