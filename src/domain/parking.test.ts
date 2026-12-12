import type { CarEvent, Place, Trip } from '@/model/types';

import { findNoteKey, noteFor, noteKeyFor, parkingHistory } from './parking';

const HOME = { lat: 13.00, lon: 77.61, label: 'Home' };
const OFFICE = { lat: 12.97, lon: 77.61, label: 'Office' };

function trip(id: string, startTs: number, endTs: number, start: Place = HOME, end: Place = OFFICE): Trip {
  return {
    id,
    source: 'cloud',
    startTs,
    endTs,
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

describe('parkingHistory', () => {
  const trips = [trip('a', 1_000, 2_000, HOME, OFFICE), trip('b', 10_000, 11_000, OFFICE, HOME)];

  it('lists trip ends newest first with how long the car stayed', () => {
    const spots = parkingHistory(trips, []);
    expect(spots.map((s) => [s.id, s.location.label, s.since, s.until])).toEqual([
      ['park@b', 'Home', 11_000, null],
      ['park@a', 'Office', 2_000, 10_000],
    ]);
  });

  it('adds an engine-off whose trip has not synced yet', () => {
    const events: CarEvent[] = [{ id: 'off1', ts: 200_000, type: 'engine_off', title: 'Engine off', location: { lat: 13.2, lon: 77.6 } }];
    const spots = parkingHistory(trips, events);
    expect(spots[0]).toMatchObject({ id: 'park@off1', since: 200_000, until: null });
    expect(spots[1].until).toBe(200_000);
  });

  it('closes the newest spot when the engine has started again', () => {
    const events: CarEvent[] = [{ id: 'on1', ts: 50_000, type: 'engine_on', title: 'Engine on' }];
    expect(parkingHistory(trips, events)[0].until).toBe(50_000);
  });

  it('skips trips without a location', () => {
    expect(parkingHistory([trip('x', 1, 2, HOME, { lat: 0, lon: 0 })], [])).toEqual([]);
  });
});

describe('parking notes', () => {
  it('keeps a note written before the trip synced', () => {
    const trips = [trip('a', 1_000, 2_000, HOME, OFFICE)];
    const off: CarEvent = { id: 'off1', ts: 300_000, type: 'engine_off', title: 'Engine off', location: { lat: 13.2, lon: 77.6 } };
    const early = parkingHistory(trips, [off])[0];
    const notes = { [noteKeyFor(early)]: 'Level B2, pillar 14' };
    // The trip lands: its end is a minute after the engine-off, same place.
    const synced = parkingHistory([...trips, trip('b', 10_000, 360_000, OFFICE, { lat: 13.2, lon: 77.6 })], [off])[0];
    expect(synced.id).not.toBe(early.id);
    expect(noteFor(synced, notes)).toBe('Level B2, pillar 14');
  });

  it('does not attach a note to a different stay at the same place', () => {
    const spot = parkingHistory([trip('a', 1_000, 2_000, HOME, OFFICE)], [])[0];
    expect(findNoteKey({ ...spot, since: spot.since + 60 * 60 * 1000 }, { [noteKeyFor(spot)]: 'x' })).toBeNull();
  });
});
