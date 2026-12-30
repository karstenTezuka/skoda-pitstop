import { fuelReadings, fuelSeries, fuelStats, rangeStart, refuelPoints } from './fuel-history';
import { startOfDay } from './trips';

const DAY = 24 * 60 * 60 * 1000;
const base = new Date(2026, 11, 1, 10).getTime();
const trip = (day: number, start: number, end: number) =>
  ({ startTs: base + day * DAY, endTs: base + day * DAY + 3_600_000, startFuelPct: start, endFuelPct: end }) as never;

describe('fuel history', () => {
  const trips = [trip(0, 90, 80), trip(2, 80, 70), trip(5, 70, 30), trip(6, 30, 100)];
  const readings = fuelReadings(trips, { ts: base + 7 * DAY, fuelPct: 100 });

  it('collects trip start/end readings and the latest status, oldest first', () => {
    expect(readings.map((p) => p.pct)).toEqual([90, 80, 80, 70, 70, 30, 30, 100, 100]);
    expect(fuelReadings([trip(0, -9999, 120)], null)).toEqual([]);
  });

  it('keeps every reading for a week', () => {
    const now = base + 7 * DAY;
    const from = rangeStart('week', now, readings[0].ts);
    expect(fuelSeries(readings, from, now, 'week').length).toBeGreaterThan(5);
  });

  it('gives one point per day for a month and fewer for longer ranges', () => {
    const now = base + 7 * DAY;
    const month = fuelSeries(readings, rangeStart('month', now, null), now, 'month');
    // One point a day from the first reading on; days before any reading are left out.
    expect(month).toHaveLength(8);
    expect(new Set(month.map((p) => startOfDay(p.ts))).size).toBe(8);
    const quarter = fuelSeries(readings, rangeStart('quarter', now, null), now, 'quarter');
    expect(quarter.length).toBeLessThanOrEqual(30);
  });

  it('carries the level forward on days with no driving', () => {
    const from = startOfDay(base);
    const s = fuelSeries(readings, from, from + 5 * DAY - 1, 'month');
    expect(s.map((p) => p.pct)).toEqual([80, 80, 70, 70, 70]);
  });

  it('counts fill-ups and fuel used', () => {
    const stats = fuelStats(readings, base - DAY, base + 8 * DAY);
    expect(stats.refuels).toBe(1);
    expect(stats.lowestPct).toBe(30);
    expect(stats.usedPerDayPct).toBeCloseTo(60 / 9, 1);
    expect(refuelPoints(readings).map((p) => p.pct)).toEqual([100]);
  });
});
