import type { Trip } from '@/model/types';

import { centreOptions, distanceKm, EVERY_DAY, formatClock, geofenceAlerts, inTimeWindow, parseClock, timeFenceAlerts, type Geofence, type TimeFence } from './fences';

const HOME = { lat: 12.9996, lon: 77.6113 };
const OFFICE = { lat: 12.972, lon: 77.6108 }; // ~3 km south
const FAR_TOWN = { lat: 13.2156, lon: 77.6369 }; // ~23 km

function trip(id: string, startTs: number, start = HOME, end = OFFICE): Trip {
  return {
    id,
    source: 'cloud',
    startTs,
    endTs: startTs + 1_800_000,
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

const at = (h: number, m = 0, day = 22) => new Date(2026, 9, day, h, m).getTime(); // 22 Oct 2026 is a Thursday

describe('distanceKm', () => {
  it('measures short and long hops', () => {
    expect(distanceKm(HOME, OFFICE)).toBeCloseTo(3.07, 1);
    expect(distanceKm(HOME, FAR_TOWN)).toBeGreaterThan(20);
    expect(distanceKm(HOME, HOME)).toBe(0);
  });
});

describe('geofenceAlerts', () => {
  const fence: Geofence = { id: 'g1', name: 'Home', center: HOME, radiusKm: 5, enabled: true, createdTs: 0 };

  it('alerts when a trip starts inside and ends outside', () => {
    const alerts = geofenceAlerts([fence], [trip('in', at(9), HOME, OFFICE), trip('out', at(10), HOME, FAR_TOWN), trip('back', at(17), FAR_TOWN, HOME)]);
    expect(alerts.map((a) => a.id)).toEqual(['geofence@g1@out']);
    expect(alerts[0]).toMatchObject({ title: 'Your car left Home', type: 'geofence', tripId: 'out' });
  });

  it('a 1 km and a 50 km fence on the same place alert separately', () => {
    const FAR_CITY = { lat: 12.3072, lon: 78.1812 }; // ~107 km
    const near = { ...fence, id: 'near', radiusKm: 1 };
    const far = { ...fence, id: 'far', name: 'City', radiusKm: 50 };
    const alerts = geofenceAlerts([near, far], [trip('office', at(9), HOME, OFFICE), trip('gnr', at(12), HOME, FAR_TOWN), trip('vdr', at(15), HOME, FAR_CITY)]);
    expect(alerts.map((a) => a.id)).toEqual(['geofence@near@office', 'geofence@near@gnr', 'geofence@near@vdr', 'geofence@far@vdr']);
  });

  it('ignores disabled fences, trips before the fence existed and trips with no location', () => {
    const t = trip('out', at(10), HOME, FAR_TOWN);
    expect(geofenceAlerts([{ ...fence, enabled: false }], [t])).toEqual([]);
    expect(geofenceAlerts([{ ...fence, createdTs: at(11) }], [t])).toEqual([]);
    expect(geofenceAlerts([fence], [trip('x', at(10), { lat: 0, lon: 0 }, FAR_TOWN)])).toEqual([]);
  });
});

describe('time fences', () => {
  const night: TimeFence = { id: 't1', name: 'Night', startMin: 23 * 60, endMin: 6 * 60, days: EVERY_DAY, enabled: true, createdTs: 0 };

  it('handles windows that cross midnight', () => {
    expect(inTimeWindow(at(23, 30), night)).toBe(true);
    expect(inTimeWindow(at(2), night)).toBe(true);
    expect(inTimeWindow(at(6), night)).toBe(false);
    expect(inTimeWindow(at(12), night)).toBe(false);
  });

  it('counts the small hours as part of the previous day’s window', () => {
    const fridayNight = { ...night, days: [5] };
    expect(inTimeWindow(at(23, 30, 23), fridayNight)).toBe(true); // Fri 23:30
    expect(inTimeWindow(at(2, 0, 24), fridayNight)).toBe(true); // Sat 02:00
    expect(inTimeWindow(at(2, 0, 23), fridayNight)).toBe(false); // Fri 02:00 belongs to Thursday
  });

  it('handles daytime windows and specific days', () => {
    const workHours = { startMin: 9 * 60, endMin: 17 * 60, days: [1, 2, 3, 4, 5] };
    expect(inTimeWindow(at(10), workHours)).toBe(true);
    expect(inTimeWindow(at(10, 0, 25), workHours)).toBe(false); // Sunday
  });

  it('alerts on trips that start inside the window', () => {
    const alerts = timeFenceAlerts([night], [trip('late', at(23, 40)), trip('day', at(14))]);
    expect(alerts.map((a) => a.id)).toEqual(['timefence@t1@late']);
    expect(alerts[0].detail).toBe('Started at 23:40, inside your 23:00–06:00 window.');
  });
});

describe('clock text', () => {
  it('parses and formats times', () => {
    expect(parseClock('23:00')).toBe(1380);
    expect(parseClock('6:30')).toBe(390);
    expect(parseClock('0630')).toBe(390);
    expect(parseClock('25:00')).toBeNull();
    expect(parseClock('soon')).toBeNull();
    expect(formatClock(390)).toBe('06:30');
  });
});

describe('centreOptions', () => {
  it('offers the parked spot first, then the most visited places', () => {
    const trips = [trip('a', at(9), HOME, OFFICE), trip('b', at(18), OFFICE, HOME), trip('c', at(19), HOME, FAR_TOWN)];
    const opts = centreOptions(trips, OFFICE);
    expect(opts[0]).toMatchObject({ key: 'parked' });
    // Home (3 visits) before Bengaluru (1); Office merges into the parked spot.
    expect(opts.slice(1).map((o) => o.point)).toEqual([HOME, FAR_TOWN]);
  });
});
