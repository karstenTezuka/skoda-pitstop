import type { Trip } from '@/model/types';

import { fillMissingStarts, filterByPurpose, purposeOf } from './trips';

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

describe('fillMissingStarts', () => {
  const base = { source: 'cloud' as const, distanceKm: 1, driverScore: null, maxSpeedKmh: 0, avgSpeedKmh: 0, idleS: 0, drivingS: 0, startOdometerKm: null, endOdometerKm: null, startFuelPct: null, endFuelPct: null, suddenBrakes: 0, suddenAccels: null, speedings: null, sharpTurns: null };
  it('uses the previous trip end when a trip has no start, and leaves known starts alone', () => {
    const t1 = { ...base, id: 'a', startTs: 1, endTs: 2, start: { lat: 12, lon: 77 }, end: { lat: 13, lon: 78, label: 'Home' } };
    const t2 = { ...base, id: 'b', startTs: 3, endTs: 4, start: { lat: 0, lon: 0 }, end: { lat: 14, lon: 79 } };
    const out = fillMissingStarts([t2, t1]);
    expect(out.find((t) => t.id === 'b')!.start).toEqual({ lat: 13, lon: 78, label: 'Home' });
    expect(out.find((t) => t.id === 'a')!.start).toEqual({ lat: 12, lon: 77 });
  });
});
