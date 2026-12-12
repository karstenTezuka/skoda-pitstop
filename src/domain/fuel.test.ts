import type { FuelFill, Trip } from '@/model/types';

import {
  aggregateKmPerL,
  detectRefuel,
  detectRefuelsFromTrips,
  fillsKmPerL,
  litresFromPct,
  plausibleFuelPrice,
  rangeKm,
  tripCostPaise,
  tripFuelL,
  tripKmPerL,
  unloggedRefuels,
} from './fuel';

const TANK = 45;

function trip(overrides: Partial<Trip>): Trip {
  return {
    id: 't',
    source: 'mock',
    startTs: 0,
    endTs: 0,
    distanceKm: 30,
    driverScore: 80,
    maxSpeedKmh: 60,
    avgSpeedKmh: 30,
    idleS: 0,
    drivingS: 3600,
    startOdometerKm: 1000,
    endOdometerKm: 1030,
    startFuelPct: 60,
    endFuelPct: 56,
    suddenBrakes: 0,
    suddenAccels: null,
    speedings: null,
    sharpTurns: null,
    start: { lat: 0, lon: 0 },
    end: { lat: 0, lon: 0 },
    ...overrides,
  };
}

function fill(odometerKm: number, litres: number, full = true): FuelFill {
  return { id: String(odometerKm), ts: 0, litres, amountPaise: 0, odometerKm, full };
}

describe('plausibleFuelPrice', () => {
  it('accepts normal pump prices and flags typos', () => {
    expect(plausibleFuelPrice(9_480)).toBe(true);
    expect(plausibleFuelPrice(100_000)).toBe(false); // ₹1,000/L: an extra zero
    expect(plausibleFuelPrice(948)).toBe(false);
  });
});

describe('litresFromPct', () => {
  it('scales by tank size and clamps', () => {
    expect(litresFromPct(50, TANK)).toBe(22.5);
    expect(litresFromPct(120, TANK)).toBe(45);
    expect(litresFromPct(-5, TANK)).toBe(0);
  });
});

describe('per-trip fuel', () => {
  it('derives litres, km/l and cost from the fuel-% delta', () => {
    const t = trip({});
    expect(tripFuelL(t, TANK)).toBeCloseTo(1.8);
    expect(tripKmPerL(t, TANK)).toBeCloseTo(16.67, 1);
    expect(tripCostPaise(t, TANK, 10000)).toBe(18000);
  });

  it('returns null when fuel did not drop or is unknown', () => {
    expect(tripFuelL(trip({ endFuelPct: 60 }), TANK)).toBeNull();
    expect(tripFuelL(trip({ startFuelPct: null }), TANK)).toBeNull();
    expect(tripCostPaise(trip({ endFuelPct: 70 }), TANK, 10000)).toBeNull();
  });
});

describe('aggregateKmPerL', () => {
  it('needs a minimum distance before trusting the average', () => {
    expect(aggregateKmPerL([trip({})], TANK)).toBeNull();
    const many = Array.from({ length: 5 }, () => trip({}));
    expect(aggregateKmPerL(many, TANK)).toBeCloseTo(16.67, 1);
  });

  it('counts short trips that read 0% used, so their fuel is not pinned on later trips', () => {
    // 4 short trips that each read no change, then one that reads the whole 2% drop.
    const flat = Array.from({ length: 4 }, () => trip({ distanceKm: 30, startFuelPct: 50, endFuelPct: 50 }));
    const drop = trip({ distanceKm: 30, startFuelPct: 50, endFuelPct: 48 });
    // 150 km on 2% of a 45 L tank (0.9 L).
    expect(aggregateKmPerL([...flat, drop], TANK)).toBeCloseTo(150 / 0.9, 1);
  });

  it('skips trips where the tank was topped up', () => {
    const many = Array.from({ length: 5 }, () => trip({}));
    const topUp = trip({ distanceKm: 20, startFuelPct: 20, endFuelPct: 80 });
    expect(aggregateKmPerL([...many, topUp], TANK)).toBeCloseTo(aggregateKmPerL(many, TANK) ?? 0, 5);
  });
});

describe('fillsKmPerL', () => {
  it('measures full-to-full and includes partial fills in between', () => {
    const fills = [fill(1000, 40), fill(1300, 10, false), fill(1600, 30)];
    // 600 km on 40 L (10 partial + 30 to fill up)
    expect(fillsKmPerL(fills)).toBeCloseTo(15);
  });

  it('ignores fills before the first full tank', () => {
    expect(fillsKmPerL([fill(900, 5, false), fill(1000, 40)])).toBeNull();
  });
});

describe('refuel detection from trips', () => {
  const trips = [
    trip({ id: 'a', startTs: 1000, endFuelPct: 18 }),
    trip({ id: 'b', startTs: 5000, startFuelPct: 94, endFuelPct: 90, startOdometerKm: 1030 }),
    trip({ id: 'c', startTs: 9000, startFuelPct: 91, endFuelPct: 88 }),
  ];

  it('finds the jump and estimates litres', () => {
    const found = detectRefuelsFromTrips(trips, TANK);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ ts: 5000, fromPct: 18, toPct: 94, odometerKm: 1030 });
    expect(found[0].litres).toBeCloseTo(34.2);
  });

  it('drops refuels that already have a logged fill nearby', () => {
    const found = detectRefuelsFromTrips(trips, TANK);
    expect(unloggedRefuels(found, [{ ...fill(1030, 34), ts: 4000 }])).toHaveLength(0);
    expect(unloggedRefuels(found, [])).toHaveLength(1);
  });
});

describe('range and refuel', () => {
  it('computes range and never goes negative', () => {
    expect(rangeKm(20, 15)).toBe(300);
    expect(rangeKm(-1, 15)).toBe(0);
  });

  it('flags a refuel only above the noise threshold', () => {
    expect(detectRefuel(20, 95)).toBe(true);
    expect(detectRefuel(40, 43)).toBe(false);
  });
});
