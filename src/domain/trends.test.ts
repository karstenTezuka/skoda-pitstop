import { bucketDays, kmPerDay, shiftWindow, trendFirst, trendSeries, trendTotal, trendWindow } from './trends';

const DAY = 24 * 60 * 60 * 1000;
const now = new Date(2026, 11, 30, 12).getTime();
const day0 = new Date(2026, 11, 24).getTime();

function trip(day: number, km: number, extra: Record<string, unknown> = {}) {
  return {
    startTs: day0 + day * DAY + 9 * 3_600_000,
    endTs: day0 + day * DAY + 10 * 3_600_000,
    distanceKm: km,
    drivingS: 3000,
    idleS: 600,
    maxSpeedKmh: 80,
    suddenBrakes: 1,
    suddenAccels: 0,
    speedings: 1,
    sharpTurns: 0,
    driverScore: 80,
    startFuelPct: 80,
    endFuelPct: 70,
    ...extra,
  } as never;
}

const input = {
  trips: [trip(0, 50), trip(0, 50, { driverScore: 60 }), trip(3, 20, { startFuelPct: 30, endFuelPct: 100 })],
  fills: [{ id: 'f', ts: day0 + 3 * DAY, litres: 30, amountPaise: 300_000, odometerKm: 500, full: true }],
  expenses: [{ id: 'e', ts: day0 + 4 * DAY, category: 'toll', amountPaise: 15_000 }] as never[],
  tankL: 45,
};

describe('trends', () => {
  const [from, to] = trendWindow('week', now, null);
  const week = (kind: Parameters<typeof trendSeries>[0]) => trendSeries(kind, input, from, to, bucketDays('week', from, to, kind));

  it('makes one bucket a day for a week and sums km', () => {
    const km = week('km');
    expect(km).toHaveLength(7);
    expect(km.map((p) => p.value)).toEqual([100, 0, 0, 20, 0, 0, 0]);
  });

  it('works out rates per bucket and leaves empty days blank', () => {
    expect(week('score')[0].value).toBe(70);
    expect(week('score')[1].value).toBeNull();
    expect(week('events')[0].value).toBeCloseTo(4);
    expect(week('idle')[0].value).toBeCloseTo((1200 / 7200) * 100);
    // 100 km on 2 × 10% of a 45 L tank = 11.1 km/l; the fill-up trip on day 3 is left out.
    expect(week('kmpl')[0].value).toBeCloseTo(100 / 9, 1);
    expect(week('kmpl')[3].value).toBeNull();
  });

  it('adds fill-ups and expenses for spending', () => {
    expect(week('spend').reduce((s, p) => s + (p.value ?? 0), 0)).toBe(3150);
    expect(trendTotal('spend', input, from, to)).toBe(3150);
  });

  it('widens buckets for longer ranges', () => {
    const [qf, qt] = trendWindow('quarter', now, null);
    expect(bucketDays('quarter', qf, qt, 'km')).toBe(7);
    expect(bucketDays('month', ...trendWindow('month', now, null), 'spend')).toBe(7);
    expect(trendSeries('km', input, qf, qt, 7).length).toBe(13);
  });

  it('steps back by whole windows and finds the first data point', () => {
    expect(shiftWindow([from, to], 1)).toEqual([from - 7 * DAY, from]);
    expect(trendFirst('km', input)).toBe(day0 + 9 * 3_600_000);
  });

  it('projects km per day from recent driving', () => {
    expect(kmPerDay(input.trips, now)).toBeCloseTo(120 / 7, 1);
    expect(kmPerDay([], now)).toBeNull();
  });
});
