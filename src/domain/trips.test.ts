import type { Trip } from '@/model/types';

import { filterByPurpose, purposeOf } from './trips';

function trip(id: string): Trip {
  return {
    id,
    source: 'cloud',
    startTs: 0,
    endTs: 1_800_000,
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
    start: { lat: 13.0, lon: 77.5 },
    end: { lat: 12.97, lon: 77.61 },
  };
}

describe('trip purpose', () => {
  const trips = [trip('a'), trip('b'), trip('c')];
  const purposes = { b: 'business' as const };

  it('treats untagged trips as personal', () => {
    expect(purposeOf(trips[0], purposes)).toBe('personal');
    expect(purposeOf(trips[1], purposes)).toBe('business');
  });

  it('filters by purpose, or not at all', () => {
    expect(filterByPurpose(trips, purposes, 'all')).toHaveLength(3);
    expect(filterByPurpose(trips, purposes, 'business').map((t) => t.id)).toEqual(['b']);
    expect(filterByPurpose(trips, purposes, 'personal').map((t) => t.id)).toEqual(['a', 'c']);
  });
});
