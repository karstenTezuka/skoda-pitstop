import type { CarEvent, Trip } from '@/model/types';

import { eventToRow, rowToEvent, rowToTrip, tripToRow } from './rows';

const trip: Trip = {
  id: 't1',
  source: 'cloud',
  startTs: 1_792_000_000_000,
  endTs: 1_792_001_800_000,
  distanceKm: 12.4,
  driverScore: 84,
  maxSpeedKmh: 71,
  avgSpeedKmh: 28,
  idleS: 240,
  drivingS: 1560,
  startOdometerKm: 15_400,
  endOdometerKm: 15_412,
  startFuelPct: 64,
  endFuelPct: 62,
  suddenBrakes: 2,
  suddenAccels: 1,
  speedings: null,
  sharpTurns: 0,
  start: { lat: 13.03, lon: 77.5, label: 'Home' },
  end: { lat: 12.97, lon: 77.61 },
};

describe('trip row round-trip', () => {
  it('survives to a row and back unchanged', () => {
    expect(rowToTrip(tripToRow(trip))).toEqual(trip);
  });

  it('keeps null numeric fields null, not zero', () => {
    const sparse: Trip = { ...trip, driverScore: null, startFuelPct: null, startOdometerKm: null };
    const back = rowToTrip(tripToRow(sparse));
    expect(back.driverScore).toBeNull();
    expect(back.startFuelPct).toBeNull();
    expect(back.startOdometerKm).toBeNull();
  });

  it('drops an absent end label rather than inventing one', () => {
    expect(rowToTrip(tripToRow(trip)).end.label).toBeUndefined();
  });
});

describe('event row round-trip', () => {
  const withLoc: CarEvent = { id: 'e1', ts: 100, type: 'engine_off', title: 'Engine off', location: { lat: 1, lon: 2 } };
  const noLoc: CarEvent = { id: 'e2', ts: 200, type: 'sudden_brake', title: 'Sudden brake' };

  it('round-trips with and without a location', () => {
    expect(rowToEvent(eventToRow(withLoc))).toEqual(withLoc);
    expect(rowToEvent(eventToRow(noLoc))).toEqual(noLoc);
  });
});
