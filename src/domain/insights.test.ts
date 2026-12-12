import type { FuelFill, Trip } from '@/model/types';

import {
  busiestDay,
  byDayOfWeek,
  commuteSummary,
  comparePeriods,
  drivingEventTotal,
  economyTrend,
  frequentRoutes,
  fuelPriceHistory,
  monthlyDistance,
  weeklyEconomy,
} from './insights';

const WEEK = 7 * 24 * 60 * 60 * 1000;

function trip(o: Partial<Trip> & { startTs: number }): Trip {
  return {
    id: `t${o.startTs}`,
    source: 'cloud',
    endTs: o.startTs + 1_800_000,
    distanceKm: 8,
    driverScore: 80,
    maxSpeedKmh: 60,
    avgSpeedKmh: 30,
    idleS: 120,
    drivingS: 1200,
    startOdometerKm: null,
    endOdometerKm: null,
    startFuelPct: null,
    endFuelPct: null,
    suddenBrakes: 0,
    suddenAccels: null,
    speedings: null,
    sharpTurns: null,
    start: { lat: 13.0, lon: 77.5, label: 'Home' },
    end: { lat: 12.97, lon: 77.61, label: 'Office' },
    ...o,
  };
}

// 22 Oct 2026 is a Thursday.
const thu = new Date(2026, 9, 22, 9, 0).getTime();

describe('frequentRoutes', () => {
  it('ranks the most-driven start→end pairs', () => {
    const trips = [
      trip({ startTs: thu }),
      trip({ startTs: thu + WEEK }),
      trip({ startTs: thu + 2 * WEEK, start: { lat: 13, lon: 77.5, label: 'Office' }, end: { lat: 13, lon: 77.5, label: 'Gym' } }),
    ];
    const routes = frequentRoutes(trips);
    expect(routes[0]).toMatchObject({ from: 'Home', to: 'Office', count: 2, totalKm: 16 });
  });
});

describe('weekday stats', () => {
  it('buckets by day of week and finds the busiest', () => {
    const trips = [trip({ startTs: thu, distanceKm: 10 }), trip({ startTs: thu + 2 * 86400_000, distanceKm: 30 })]; // Thu, Sat
    const stats = byDayOfWeek(trips);
    expect(stats[4].km).toBe(10); // Thursday
    expect(stats[6].km).toBe(30); // Saturday
    expect(busiestDay(trips)?.dow).toBe(6);
  });
});

describe('weeklyEconomy', () => {
  it('computes km/l per week from fuel deltas and ignores thin weeks', () => {
    const trips = [
      trip({ startTs: thu, distanceKm: 60, startFuelPct: 80, endFuelPct: 72 }), // 3.6 L on 45 L tank
      trip({ startTs: thu + WEEK, distanceKm: 5, startFuelPct: 70, endFuelPct: 69 }), // thin → excluded
    ];
    const points = weeklyEconomy(trips, 45);
    expect(points).toHaveLength(1);
    expect(points[0].kmPerL).toBeCloseTo(60 / 3.6, 1);
  });

  it('reports a trend direction', () => {
    expect(economyTrend([{ weekTs: 1, kmPerL: 16 }, { weekTs: 2, kmPerL: 14 }])).toBeCloseTo(-2);
    expect(economyTrend([{ weekTs: 1, kmPerL: 16 }])).toBeNull();
  });
});

describe('fuelPriceHistory', () => {
  it('computes ₹/L paid per fill, oldest first', () => {
    const fills: FuelFill[] = [
      { id: 'b', ts: 20, litres: 10, amountPaise: 95000, odometerKm: 0, full: true },
      { id: 'a', ts: 10, litres: 20, amountPaise: 188000, odometerKm: 0, full: true },
    ];
    const history = fuelPriceHistory(fills);
    expect(history.map((p) => p.pricePaise)).toEqual([9400, 9500]);
  });
});

describe('commuteSummary', () => {
  it('identifies a repeated route as the commute', () => {
    const trips = Array.from({ length: 5 }, (_, i) => trip({ startTs: thu + i * 86400_000 }));
    const commute = commuteSummary(trips);
    expect(commute?.route.from).toBe('Home');
    expect(commute?.perWeek).toBeGreaterThan(0);
  });

  it('returns null when nothing repeats enough', () => {
    expect(commuteSummary([trip({ startTs: thu })])).toBeNull();
  });
});

describe('monthlyDistance', () => {
  it('rolls up trips by month, oldest first', () => {
    const nov = new Date(2026, 10, 1, 9).getTime();
    const months = monthlyDistance([trip({ startTs: thu, distanceKm: 10 }), trip({ startTs: nov, distanceKm: 20 })]);
    expect(months).toHaveLength(2);
    expect(months[0].km).toBe(10);
    expect(months[1].km).toBe(20);
  });
});

describe('comparePeriods', () => {
  // Thursday 22 Oct 2026, 09:00. This week began Monday 19 Oct.
  const now = thu;
  const DAY = 24 * 60 * 60 * 1000;
  const trips = [
    trip({ startTs: now - 2 * DAY, distanceKm: 10, suddenBrakes: 1 }), // Tue this week
    trip({ startTs: now - 1 * DAY, distanceKm: 20, speedings: 2 }), // Wed this week
    trip({ startTs: now - 8 * DAY, distanceKm: 5 }), // Wed last week: same stretch
    trip({ startTs: now - 5 * DAY, distanceKm: 99 }), // Sat last week: after the same point
  ];

  it('compares this week so far with the same stretch of last week', () => {
    const c = comparePeriods(trips, now, 'week');
    expect(c.current.count).toBe(2);
    expect(c.current.distanceKm).toBe(30);
    expect(c.previous.count).toBe(1);
    expect(c.previous.distanceKm).toBe(5);
    expect(drivingEventTotal(c.current)).toBe(3);
  });

  it('gives km per weekday for both weeks, Monday first', () => {
    const c = comparePeriods(trips, now, 'week');
    expect(c.days).toHaveLength(7);
    expect(new Date(c.days[0].dayTs).getDay()).toBe(1);
    expect(c.days[1].current).toBe(10); // Tue
    expect(c.days[2].current).toBe(20); // Wed
    expect(c.days[2].previous).toBe(5);
    expect(c.days[5].previous).toBe(99); // whole of last week, for the chart
    expect(c.days[6].current).toBe(0); // Sunday hasn't happened
  });

  it('caps the previous month at its own end', () => {
    // 31 Oct vs a 30-day September.
    const oct31 = new Date(2026, 9, 31, 20, 0).getTime();
    const c = comparePeriods([], oct31, 'month');
    expect(c.previousTo).toBe(c.currentFrom);
    expect(new Date(c.previousFrom).getMonth()).toBe(8);
  });
});
