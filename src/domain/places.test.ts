import type { Trip } from '@/model/types';

import { applyLabels, pendingPlaces, placeKey, placeLabel, withLabel } from './places';

function trip(id: string, startTs: number, start: Trip['start'], end: Trip['end']): Trip {
  return {
    id,
    source: 'cloud',
    startTs,
    endTs: startTs + 1,
    distanceKm: 8,
    driverScore: 80,
    maxSpeedKmh: 60,
    avgSpeedKmh: 30,
    idleS: 60,
    drivingS: 1200,
    startOdometerKm: null,
    endOdometerKm: null,
    startFuelPct: null,
    endFuelPct: null,
    suddenBrakes: 0,
    suddenAccels: null,
    speedings: null,
    sharpTurns: null,
    start,
    end,
  };
}

const HOME = { lat: 12.99961, lon: 77.61129 };
const OFFICE = { lat: 13.21562, lon: 77.63691 };

describe('placeLabel', () => {
  it('adds the city so similar neighbourhood names stay distinct', () => {
    expect(placeLabel({ subLocality: 'Indiranagar', locality: 'Bengaluru', name: 'CMH Road' })).toBe('Indiranagar, Bengaluru');
    expect(placeLabel({ subLocality: 'HSR Layout', locality: 'Bengaluru' })).toBe('HSR Layout, Bengaluru');
    expect(placeLabel({ locality: 'Bengaluru', name: 'Silk Board Junction' })).toBe('Bengaluru');
    expect(placeLabel({ subLocality: 'Bengaluru Cantonment', locality: 'Bengaluru' })).toBe('Bengaluru Cantonment');
    expect(placeLabel({ name: 'Somewhere' })).toBe('Somewhere');
    expect(placeLabel(null)).toBeNull();
  });
});

describe('places', () => {
  it('keys points on a ~100 m grid', () => {
    expect(placeKey(HOME)).toBe('13.000,77.611');
    expect(placeKey({ lat: 12.9998, lon: 77.6114 })).toBe(placeKey(HOME));
  });

  it('lists unnamed trip ends once, newest first, skipping known and empty points', () => {
    const trips = [trip('old', 1, HOME, OFFICE), trip('new', 2, OFFICE, HOME), trip('x', 3, { lat: 0, lon: 0 }, { ...HOME, label: 'Old name' })];
    // Newest first; a place with an old name is still looked up (VW never sends names).
    expect(pendingPlaces(trips, {}, 10).map(placeKey)).toEqual([placeKey(HOME), placeKey(OFFICE)]);
    expect(pendingPlaces(trips, { [placeKey(HOME)]: 'Indiranagar' }, 10)).toEqual([OFFICE]);
    expect(pendingPlaces(trips, {}, 1)).toHaveLength(1);
  });

  it('fills labels from the cache and reports only changed trips', () => {
    const trips = [trip('a', 1, HOME, OFFICE), trip('b', 2, { ...OFFICE, label: 'HSR Layout' }, { lat: 0, lon: 0 })];
    const { trips: next, changed } = applyLabels(trips, { [placeKey(HOME)]: 'Indiranagar', [placeKey(OFFICE)]: 'HSR Layout' });
    expect(next[0].start.label).toBe('Indiranagar');
    expect(next[0].end.label).toBe('HSR Layout');
    expect(next[1]).toBe(trips[1]); // same name already, unknown point untouched
    expect(changed.map((t) => t.id)).toEqual(['a']);
    // A newer cached name replaces an older one.
    expect(withLabel({ ...HOME, label: 'Indiranagar' }, { [placeKey(HOME)]: 'Indiranagar, Bengaluru' }).label).toBe('Indiranagar, Bengaluru');
    expect(applyLabels(trips, {}).trips).toBe(trips);
    expect(withLabel(HOME, {})).toBe(HOME);
  });
});
