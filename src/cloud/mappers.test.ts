import { CloudError } from './errors';
import {
  carIdFrom,
  classifyEventName,
  eventCounts,
  mapEvents,
  mapTelemetry,
  mapItinerary,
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

  it('drops the -9999 "no reading" sentinel used by the eSIM API', () => {
    const t = mapTelemetry({ telemetry: { InCarTemp: { value: -9999 }, CoolantTemperature: { value: 87 } } }, 0);
    expect(t.coolantC).toBe(87);
    // The cabin-temp field maps to no modelled property, but -9999 must never surface as a value anywhere.
    expect(mapTelemetry({ telemetry: { IntakeAirTemperature: { value: -9999 } } }, 0).intakeAirC).toBeNull();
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

  it('reads an empty eSIM "no trips" message as an empty list', () => {
    expect(mapTrips({ message: 'No trips available for the given vehicle and date range' })).toEqual([]);
  });

  it('reads eSIM lat/lon that arrive as single-element arrays', () => {
    const [t] = mapTrips(
      {
        trips: [
          {
            id: 'g',
            startTime: 1_798_302_806_862,
            endTime: 1_798_303_106_556,
            distance: 2,
            startLocation: { latitude: [13.0416], longitude: [77.6205] },
            endLocation: { latitude: [12.9716], longitude: [77.5946] },
          },
        ],
      },
      true
    );
    expect(t.start).toEqual({ lat: 13.0416, lon: 77.6205 });
    expect(t.end).toEqual({ lat: 12.9716, lon: 77.5946 });
  });

  it('in-built (eSIM) trips use seconds and kilometres, not minutes and metres', () => {
    // A 5-minute, ~1 km trip: eSIM sends distance in km and times in seconds.
    const esim = {
      id: 'z',
      startTime: 1_798_302_806_862,
      endTime: 1_798_303_106_556,
      distance: 1.0,
      drivingTime: 30,
      idleTime: 210,
      maxSpeed: 40,
      speed: 22,
      driverScore: 100,
      startLocation: { latitude: 12.9, longitude: 77.6 },
      endLocation: { latitude: 12.95, longitude: 77.65 },
    };
    const [t] = mapTrips({ trips: [esim] }, true);
    expect(t).toMatchObject({ distanceKm: 1.0, drivingS: 30, idleS: 210 });
    // The same raw numbers on the Cerence path would be metres and minutes.
    const [c] = mapTrips({ trips: [esim] });
    expect(c).toMatchObject({ distanceKm: 0.001, drivingS: 30 * 60, idleS: 210 * 60 });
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

  it('reads the registration from dongle or eSIM fields', () => {
    expect(mapUserInfo({ vehicle: [{ vinNo: 'V', telematics_RegistrationNumber: 'KA01AB1234' }] }).profile.regNo).toBe('KA01AB1234');
    expect(mapUserInfo({ vehicle: [{ vinNo: 'V', registrationNo: 'KA02CD5678' }] }).profile.regNo).toBe('KA02CD5678');
    expect(mapUserInfo({ vehicle: [{ vinNo: 'V' }] }).profile.regNo).toBe('');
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

describe('eSIM extras', () => {
  const esim = {
    netSignal: 2,
    devices: null,
    telemetry: {
      DoorStatusDriver: { value: 0 },
      DoorStatusPassanger: { value: 0 },
      DoorStatusDriverRear: { value: 0 },
      DoorStatusPassangerRear: { value: 0 },
      DoorStatusTrunk: { value: 1 },
      DoorStatusBonnet: { value: 0 },
      AmbientTemp: { value: 24.5, unit: 'celsius' },
      ACsetTemp: { value: 20.5, unit: 'celsius' },
      AcStatus: { value: 0 },
      BlowerSpeed: { value: 2 },
      GearPosition: { value: 1 },
      Stolenvehicle: { value: 'normal' },
      ImpactStatus: { value: 'normal' },
    },
  };

  it('reads doors, climate, gear and flags into cabin, and the top-level signal', () => {
    const t = mapTelemetry(esim, 0);
    expect(t.signalBars).toBe(2);
    expect(t.cabin).toMatchObject({
      doors: { driver: false, boot: true, bonnet: false },
      ambientC: 24.5,
      acSetC: 20.5,
      acOn: false,
      blower: 2,
      gear: 1,
      theft: 'normal',
      impact: 'normal',
    });
  });

  it('leaves cabin out for dongle cars', () => {
    expect(mapTelemetry({ telemetry: { FuelLevel: { value: 50 } } }, 0).cabin).toBeUndefined();
  });

  it('adds speed vs limit to speed-limit events', () => {
    const [e] = mapEvents({
      events: [{ type: 'speedLimit', actualSpeed: 81, speedLimit: 80, timestamp: 5, location: { timestamp: 1_797_790_814_850, latitude: 13, longitude: 77 } }],
    });
    expect(e).toMatchObject({ type: 'speeding', detail: '81 km/h in a 80 km/h zone', ts: 1_797_790_814_850 });
  });

  it('reads the trip tag and the recorded GPS path', () => {
    const [t] = mapTrips({ trips: [{ id: 'b', startTime: 1, endTime: 2, distance: 3, tags: ['Business'] }] }, true);
    expect(t.serverPurpose).toBe('business');
    expect(
      mapItinerary({
        itinerary: [
          { latitude: [13.04, 13.05], longitude: [77.62, 77.63] },
          { latitude: [0, 13.06], longitude: [0, 77.64] },
        ],
      })
    ).toEqual([
      { lat: 13.04, lon: 77.62 },
      { lat: 13.05, lon: 77.63 },
      { lat: 13.06, lon: 77.64 },
    ]);
  });
});
