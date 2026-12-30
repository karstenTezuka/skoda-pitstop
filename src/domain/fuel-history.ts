/**
 * Fuel level over time, built from readings the app already has: each trip's start and end fuel
 * level plus the latest car status. Fuel only changes while driving or filling up, so between
 * readings the level is carried forward.
 */
import type { Telemetry, Trip } from '@/model/types';

import { startOfDay } from './trips';

export interface FuelPoint {
  ts: number;
  pct: number;
}

export type FuelRange = 'week' | 'month' | 'quarter' | 'all';

const DAY_MS = 24 * 60 * 60 * 1000;
/** A rise this big between readings is a fill-up, not sensor noise. */
const REFUEL_JUMP_PCT = 15;

/** Every reading, oldest first, one per timestamp. Sentinel and out-of-range values are dropped. */
export function fuelReadings(trips: Trip[], telemetry: Pick<Telemetry, 'ts' | 'fuelPct'> | null): FuelPoint[] {
  const byTs = new Map<number, number>();
  const add = (ts: number, pct: number | null | undefined) => {
    if (pct == null || !Number.isFinite(pct) || pct < 0 || pct > 100 || !ts) return;
    byTs.set(ts, pct);
  };
  for (const t of trips) {
    add(t.startTs, t.startFuelPct);
    add(t.endTs, t.endFuelPct);
  }
  if (telemetry) add(telemetry.ts, telemetry.fuelPct);
  return [...byTs.entries()].sort((a, b) => a[0] - b[0]).map(([ts, pct]) => ({ ts, pct }));
}

/** Start of the window for a range, ending now. `all` starts at the first reading. */
export function rangeStart(range: FuelRange, now: number, first: number | null): number {
  const today = startOfDay(now);
  if (range === 'week') return today - 6 * DAY_MS;
  if (range === 'month') return today - 29 * DAY_MS;
  if (range === 'quarter') return today - 89 * DAY_MS;
  return first != null ? startOfDay(first) : today - 29 * DAY_MS;
}

/**
 * Points to draw for [from, to]. A week shows every reading. Longer windows show one point per
 * bucket (the level at the end of it), with the bucket sized so the chart keeps about 30 points:
 * one per day for a month, every 3 days for three months, and so on.
 */
export function fuelSeries(readings: FuelPoint[], from: number, to: number, range: FuelRange): FuelPoint[] {
  const before = [...readings].reverse().find((p) => p.ts < from);
  const inside = readings.filter((p) => p.ts >= from && p.ts <= to);
  if (range === 'week') {
    const lead = before ? [{ ts: from, pct: before.pct }] : [];
    return [...lead, ...inside];
  }
  const days = Math.max(1, Math.ceil((to - from) / DAY_MS));
  const bucket = Math.max(1, Math.round(days / 30)) * DAY_MS;
  const out: FuelPoint[] = [];
  let level = before?.pct ?? null;
  let i = 0;
  for (let start = from; start < to; start += bucket) {
    const end = Math.min(start + bucket, to + 1);
    while (i < inside.length && inside[i].ts < end) level = inside[i++].pct;
    if (level != null) out.push({ ts: Math.min(end - 1, to), pct: level });
  }
  return out;
}

export interface FuelStats {
  refuels: number;
  lowestPct: number | null;
  /** Average fuel used per day over the window, in percent of the tank (fills excluded). */
  usedPerDayPct: number | null;
}

export function fuelStats(readings: FuelPoint[], from: number, to: number): FuelStats {
  const inside = readings.filter((p) => p.ts >= from && p.ts <= to);
  let refuels = 0;
  let used = 0;
  for (let k = 1; k < inside.length; k++) {
    const d = inside[k].pct - inside[k - 1].pct;
    if (d >= REFUEL_JUMP_PCT) refuels += 1;
    else if (d < 0) used -= d;
  }
  const days = Math.max(1, (to - from) / DAY_MS);
  return {
    refuels,
    lowestPct: inside.length ? Math.min(...inside.map((p) => p.pct)) : null,
    usedPerDayPct: inside.length > 1 ? used / days : null,
  };
}

/** Fill-ups seen in the readings: when and how much was added. */
export function refuelPoints(readings: FuelPoint[]): FuelPoint[] {
  const out: FuelPoint[] = [];
  for (let k = 1; k < readings.length; k++) {
    if (readings[k].pct - readings[k - 1].pct >= REFUEL_JUMP_PCT) out.push(readings[k]);
  }
  return out;
}
