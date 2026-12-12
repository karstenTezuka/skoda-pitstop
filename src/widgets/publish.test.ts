import type { CarSnapshot } from '@/sources/types';

import { buildSnapshot } from './publish';

const car: CarSnapshot = {
  profile: {
    model: 'Virtus',
    variant: 'GT',
    engine: '1.0 TSI',
    gearbox: '6MT',
    colour: 'White',
    regNo: 'GJ',
    vin: 'V',
    connectedSince: null,
    insuranceExpiry: null,
    pucExpiry: null,
    warrantyEnd: null,
    servicePlanEnd: null,
  },
  telemetry: {
    ts: 1_000_000,
    source: 'cloud',
    engineOn: false,
    fuelPct: 46,
    odometerKm: 23435,
    speedKmh: 0,
    rpm: 0,
    coolantC: 55,
    intakeAirC: 42,
    engineLoadPct: 0,
    batteryV: 12.3,
    milOn: false,
    distanceWithMilKm: 0,
    distanceSinceDtcClearKm: 10616,
    signalBars: 5,
  },
  trips: [
    {
      id: 't1',
      source: 'cloud',
      startTs: 900_000,
      endTs: 950_000,
      distanceKm: 8.3,
      driverScore: 80,
      maxSpeedKmh: 60,
      avgSpeedKmh: 30,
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
      start: { lat: 13.0, lon: 77.5, label: 'Home' },
      end: { lat: 12.97, lon: 77.61, label: 'Office' },
    },
  ],
  events: [],
  parking: { location: { lat: 12.97, lon: 77.61, label: 'Office' }, since: 950_000, source: 'cloud' },
  batteryHistory: [],
};

describe('buildSnapshot', () => {
  it('summarises the car for widgets', () => {
    const s = buildSnapshot({ car, fills: [], reminders: [], tankL: 45, now: 2_000_000, privacy: false });
    expect(s.carName).toBe('Virtus');
    expect(s.fuelPct).toBe(46);
    expect(s.odometerKm).toBe(23435);
    expect(s.batterySeverity).toBe('warn'); // 12.3 V parked
    expect(s.rangeKm).toBeGreaterThan(0);
    expect(s.parkedLabel).toBe('Office');
    expect(s.lastTripLabel).toBe('Home → Office · 8.3 km');
  });

  it('respects privacy mode', () => {
    const s = buildSnapshot({ car, fills: [], reminders: [], tankL: 45, now: 2_000_000, privacy: true });
    expect(s.parkedLabel).toBe('Parked');
    expect(s.lastTripLabel).toBe('Trip · 8.3 km');
  });

  it('returns an empty snapshot when there is no car', () => {
    const s = buildSnapshot({ car: null, fills: [], reminders: [], tankL: 45, now: 5, privacy: false });
    expect(s.fuelPct).toBeNull();
    expect(s.writtenTs).toBe(5);
  });
});
