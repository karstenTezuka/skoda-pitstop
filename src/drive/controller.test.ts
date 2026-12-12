import type { CarSnapshot } from '@/sources/types';

import { nextDriveAction, type DriveSession } from './controller';

function car(engineOn: boolean, odo: number, speed: number): CarSnapshot {
  return {
    profile: {
      model: 'Virtus', variant: '', engine: '', gearbox: '', colour: '', regNo: '', vin: '',
      connectedSince: null, insuranceExpiry: null, pucExpiry: null, warrantyEnd: null, servicePlanEnd: null,
    },
    telemetry: {
      ts: 1000, source: 'cloud', engineOn, fuelPct: 50, odometerKm: odo, speedKmh: speed, rpm: engineOn ? 1500 : 0,
      coolantC: 80, intakeAirC: 30, engineLoadPct: 20, batteryV: 14, milOn: false,
      distanceWithMilKm: 0, distanceSinceDtcClearKm: 0, signalBars: 4,
    },
    trips: [],
    events: [],
    parking: { location: { lat: 1, lon: 2, label: 'Home' }, since: 0, source: 'cloud' },
    batteryHistory: [],
  };
}

describe('nextDriveAction', () => {
  it('starts a session when the engine turns on', () => {
    const a = nextDriveAction({ car: car(true, 100, 40), session: null, now: 5000, privacy: false });
    expect(a.kind).toBe('start');
    if (a.kind === 'start') {
      expect(a.session.startOdometerKm).toBe(100);
      expect(a.state.title).toBe('From Home');
      expect(a.state.speedKmh).toBe(40);
    }
  });

  it('updates distance from the odometer delta while driving', () => {
    const session: DriveSession = { startedTs: 1000, startOdometerKm: 100, startLabel: 'Home' };
    const a = nextDriveAction({ car: car(true, 112, 55), session, now: 6000, privacy: false });
    expect(a.kind).toBe('update');
    if (a.kind === 'update') expect(a.state.distanceKm).toBe(12);
  });

  it('ends the session when the engine turns off', () => {
    const session: DriveSession = { startedTs: 1000, startOdometerKm: 100, startLabel: 'Home' };
    const a = nextDriveAction({ car: car(false, 120, 0), session, now: 7000, privacy: false });
    expect(a.kind).toBe('end');
  });

  it('does nothing when parked and no session', () => {
    expect(nextDriveAction({ car: car(false, 100, 0), session: null, now: 1, privacy: false }).kind).toBe('none');
  });

  it('hides the place label in privacy mode', () => {
    const a = nextDriveAction({ car: car(true, 100, 40), session: null, now: 1, privacy: true });
    if (a.kind === 'start') expect(a.state.title).toBe('Driving');
  });
});
