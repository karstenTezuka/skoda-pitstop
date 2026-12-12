import { CloudError } from './errors';
import {
  carIdFrom,
  classifyEventName,
  eventCounts,
  mapEvents,
  mapTelemetry,
  mapTrips,
  mapUserInfo,
  parkingFromEvents,
  parseLooseDate,
  teleTokenFrom,
  toMs,
} from './mappers';

// Fixtures use the service's field names; all values are invented.
const TELEMETRY = {
  telemetry: {
    FuelLevel: { value: 62 },
    Speed: { value: 0 },
    EngineSpeed: { value: 0 },
    CoolantTemperature: { value: 81 },
    ControlModuleVoltage: { value: 12.48 },
    IntakeAirTemperature: { value: 33 },
    EngineLoad: { value: 0 },
    Odometer: { value: 15432 },
    IsMILOn: { value: false },
    DistanceWithMIL: { value: 0 },
    DistanceSinceDTCClear: { value: 6400 },
    engine: 'OFF',
    timestamp: 1_792_000_000,
  },
  devices: [{ netSignal: 4, status: 'active', firmware: { version: '1.2' } }],
};

describe('mapTelemetry', () => {
  it('reads value-wrapped metrics', () => {
    const t = mapTelemetry(TELEMETRY, 0);
    expect(t).toMatchObject({
      fuelPct: 62,
      odometerKm: 15432,
      batteryV: 12.48,
      coolantC: 81,
      milOn: false,
      engineOn: false,
      signalBars: 4,
      ts: 1_792_000_000_000,
    });
  });

  it('tolerates missing metrics and falls back to fetch time', () => {
    const t = mapTelemetry({ telemetry: { engine: 'ON' } }, 42);
    expect(t.fuelPct).toBeNull();
    expect(t.engineOn).toBe(true);
    expect(t.ts).toBe(42);
  });

  it('flags a changed shape', () => {
    expect(() => mapTelemetry({ car: {} }, 0)).toThrow(CloudError);
  });
});

describe('mapTrips', () => {
  const trip = {
    id: 'abc',
    startTime: 1_792_000_000,
    endTime: 1_792_001_800,
    distance: 12_400,
    driverScore: 84,
    maxSpeed: 71,
    speed: 28,
    idleTime: 4,
    drivingTime: 26,
    startOdometer: { value: 15_400 },
    endOdometer: { value: 15_412 },
    startFuelLevel: { value: 64 },
    endFuelLevel: { value: 62 },
    eventCount: { 'sudden brake': 2 },
    startLocation: { latitude: 13.03, longitude: 77.5 },
    endLocation: { latitude: 12.97, longitude: 77.61 },
  };

  it('converts units (metres, minutes, epoch seconds)', () => {
    const [t] = mapTrips({ trips: [trip] });
    expect(t).toMatchObject({
      id: 'abc',
      distanceKm: 12.4,
      drivingS: 26 * 60,
      idleS: 4 * 60,
      startTs: 1_792_000_000_000,
      suddenBrakes: 2,
      startFuelPct: 64,
      end: { lat: 12.97, lon: 77.61 },
    });
  });

  it('reads every driving-event count, leaving unreported kinds unknown', () => {
    expect(eventCounts({ 'sudden brake': 2 })).toEqual({ suddenBrakes: 2, suddenAccels: null, speedings: null, sharpTurns: null });
    expect(eventCounts({ 'sudden brake': 1, 'sudden acceleration': 3, overspeed: 4, 'sharp turn': 0 })).toEqual({
      suddenBrakes: 1,
      suddenAccels: 3,
      speedings: 4,
      sharpTurns: 0,
    });
    expect(eventCounts(null)).toEqual({ suddenBrakes: 0, suddenAccels: null, speedings: null, sharpTurns: null });
  });

  it('falls back to the odometer delta when distance is missing', () => {
    const [t] = mapTrips({ trips: [{ ...trip, distance: 0 }] });
    expect(t.distanceKm).toBe(12);
  });

  it('surfaces a server message and rejects a changed shape', () => {
    expect(() => mapTrips({ message: 'The max query time range is 2592000' })).toThrow('max query');
    expect(() => mapTrips({})).toThrow(CloudError);
  });
});

describe('events and parking', () => {
  const body = {
    events: [
      { id: '1', type: 'engine', event: 'on', timestamp: 100, location: { latitude: 1, longitude: 2 } },
      { id: '2', type: 'alarm', name: 'SUDDEN BRAKE', timestamp: 200 },
      { id: '3', type: 'engine', event: 'off', timestamp: 300, location: { latitude: 3, longitude: 4 } },
      { id: '4', type: 'alarm', name: 'SHARP TURN', timestamp: 250 },
    ],
  };

  it('classifies events newest first', () => {
    const events = mapEvents(body);
    expect(events.map((e) => e.type)).toEqual(['engine_off', 'sharp_turn', 'sudden_brake', 'engine_on']);
    expect(events[1].title).toBe('Sharp turn');
  });

  it('recognises every alert type the official app filters by', () => {
    const names: [string, string][] = [
      ['Sudden Acceleration', 'sudden_accel'],
      ['Sudden Brake', 'sudden_brake'],
      ['Route Deviation', 'route_deviation'],
      ['Tow', 'tow'],
      ['Geo Fence', 'geofence'],
      ['Time Fence', 'timefence'],
      ['Impact', 'impact'],
      ['Dongle Removed', 'dongle_removed'],
      ['Speeding', 'speeding'],
      ['OVER_SPEED', 'speeding'],
      ['Normal Speed', 'alarm'],
      ['Maintenance', 'maintenance'],
      ['Insurance', 'insurance'],
      ['Low Fuel', 'low_fuel'],
      ['Low Battery', 'low_battery'],
      ['Idle', 'idle'],
      ['Sharp Turn', 'sharp_turn'],
    ];
    for (const [name, type] of names) expect([name, classifyEventName(name)]).toEqual([name, type]);
    expect(classifyEventName('Something new')).toBeNull();
  });

  it('keeps an unknown alert under its own name', () => {
    const [e] = mapEvents({ events: [{ id: 'x', type: 'alarm', name: 'BONNET OPEN', timestamp: 1 }] });
    expect(e).toMatchObject({ type: 'alarm', title: 'Bonnet open' });
  });

  it('parks at the newest engine-off with coordinates', () => {
    expect(parkingFromEvents(mapEvents(body))).toEqual({ location: { lat: 3, lon: 4 }, since: 300_000, source: 'cloud' });
  });
});

describe('profile and tokens', () => {
  it('maps the first vehicle and parses Indian-style dates', () => {
    const info = mapUserInfo({
      vehicle: [{ vinNo: 'VIN123', model: 'Virtus', variant: 'Highline', color: 'Rising Blue', insuranceExpireDate: '05-12-2026' }],
    });
    expect(info.vin).toBe('VIN123');
    expect(info.profile.model).toBe('Virtus');
    expect(new Date(info.profile.insuranceExpiry!).getMonth()).toBe(11);
    expect(() => mapUserInfo({ vehicle: [] })).toThrow(CloudError);
  });

  it('reads tokens and car id from either shape', () => {
    expect(teleTokenFrom({ loginInfo: { tokenInfo: { accessToken: 'a' } } }).token).toBe('a');
    expect(teleTokenFrom({ accessToken: 'b' }).token).toBe('b');
    expect(carIdFrom({ cars: [{ _id: 'c1' }] })).toBe('c1');
    expect(carIdFrom({ cars: [] })).toBeNull();
  });

  it('parses dates loosely', () => {
    expect(parseLooseDate('2026-11-30T00:00:00Z')).toBe(Date.parse('2026-11-30T00:00:00Z'));
    expect(parseLooseDate('31/01/2027')).toBe(new Date(2027, 0, 31).getTime());
    expect(parseLooseDate('')).toBeNull();
    expect(toMs(1_700_000_000)).toBe(1_700_000_000_000);
    expect(toMs(1_700_000_000_000)).toBe(1_700_000_000_000);
  });
});
