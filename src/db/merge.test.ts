import type { Trip } from '@/model/types';

import { mergeTrips, sortTripsDesc } from './merge';

function trip(id: string, startTs: number, withPlace = false, label?: string): Trip {
  return {
    id,
    source: 'cloud',
    startTs,
    endTs: startTs + 1000,
    distanceKm: 5,
    driverScore: 80,
    maxSpeedKmh: 50,
    avgSpeedKmh: 25,
    idleS: 0,
    drivingS: 1000,
    startOdometerKm: null,
    endOdometerKm: null,
    startFuelPct: null,
    endFuelPct: null,
    suddenBrakes: 0,
    suddenAccels: null,
    speedings: null,
    sharpTurns: null,
    start: withPlace ? { lat: 1, lon: 2, label } : { lat: 0, lon: 0 },
    end: withPlace ? { lat: 3, lon: 4 } : { lat: 0, lon: 0 },
  };
}

describe('mergeTrips', () => {
  it('keeps old history and adds new trips, sorted by start', () => {
    const stored = [trip('a', 100), trip('b', 200)];
    const incoming = [trip('b', 200), trip('c', 300)];
    expect(mergeTrips(stored, incoming).map((t) => t.id)).toEqual(['a', 'b', 'c']);
  });

  it('does not erase coordinates when a refetch loses them', () => {
    const stored = [trip('a', 100, true, 'Home')];
    const incoming = [trip('a', 100, false)];
    const merged = mergeTrips(stored, incoming);
    expect(merged[0].start.lat).toBe(1);
    expect(merged[0].start.label).toBe('Home');
  });

  it('adopts a new label when the fetch provides one', () => {
    const stored = [trip('a', 100, true)];
    const incoming = [trip('a', 100, true, 'Office')];
    expect(mergeTrips(stored, incoming)[0].start.label).toBe('Office');
  });
});

describe('sortTripsDesc', () => {
  it('sorts newest first and limits', () => {
    const trips = [trip('a', 100), trip('b', 300), trip('c', 200)];
    expect(sortTripsDesc(trips, 2).map((t) => t.id)).toEqual(['b', 'c']);
  });
});
