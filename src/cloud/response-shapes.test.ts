/**
 * Regression tests for the response shapes the VW India telematics service returns
 * (units wrapped as { value, unit }, epoch-second timestamps, engine as "ON"/"OFF").
 * All values are synthetic: never paste real responses (VIN, places, odometer) here.
 */
import { CloudError } from './errors';
import { mapEvents, mapTelemetry, mapTrips, parkingFromEvents, toBars } from './mappers';

const TELEMETRY = {
  _id: 'x',
  id: 'x',
  vin: 'x',
  brand: 'Volkswagen',
  model: 'Taigun',
  modelYear: '2025',
  timestamp: 1700000000,
  fleets: [],
  telemetry: {
    Speed: { value: 0, unit: 'km/h' },
    EngineSpeed: { value: 1500, unit: 'rpm' },
    IsMILOn: { value: false },
    CoolantTemperature: { value: 60, unit: 'celsius' },
    DistanceWithMIL: { value: 0, unit: 'km' },
    IntakeAirTemperature: { value: 35, unit: 'celsius' },
    Odometer: { value: 12345, unit: 'km' },
    EngineLoad: { value: 30, unit: 'percent' },
    FuelLevel: { value: 50, unit: 'percent' },
    ControlModuleVoltage: { value: 12.3, unit: 'V' },
    engine: 'OFF',
    DistanceSinceDTCClear: { value: 5000, unit: 'km' },
    timestamp: 1700000600,
  },
  devices: [{ id: 'x', netSignal: 31, status: 'HEARTBEAT', firmware: { version: 'TEST_FW_1' } }],
};

const EVENTS = {
  events: [
    { id: 'a', type: 'engine', event: 'off', location: { longitude: 77.5955, latitude: 12.979, timestamp: 0 }, timestamp: 1700000100 },
    { id: 'b', type: 'engine', event: 'on', location: { longitude: 77.5955, latitude: 12.979, timestamp: 0 }, timestamp: 1700000050 },
  ],
};

describe('telemetry shape', () => {
  it('reads every live value with units present', () => {
    const t = mapTelemetry(TELEMETRY, 0);
    expect(t).toMatchObject({
      fuelPct: 50,
      odometerKm: 12345,
      rpm: 1500,
      coolantC: 60,
      intakeAirC: 35,
      engineLoadPct: 30,
      batteryV: 12.3,
      milOn: false,
      distanceSinceDtcClearKm: 5000,
      engineOn: false,
      signalBars: 5,
      ts: 1700000600000,
    });
  });
});

describe('netSignal to bars', () => {
  it('maps the 0–31 RSSI scale', () => {
    expect(toBars(31)).toBe(5);
    expect(toBars(0)).toBe(0);
    expect(toBars(16)).toBe(3);
    expect(toBars(4)).toBe(4); // already small: treated as bars
    expect(toBars(null)).toBeNull();
  });
});

describe('events shape', () => {
  it('maps engine events and derives the parking spot', () => {
    const events = mapEvents(EVENTS);
    expect(events[0]).toMatchObject({ type: 'engine_off', ts: 1700000100000 });
    expect(parkingFromEvents(events)).toMatchObject({ since: 1700000100000, location: { lat: 12.979, lon: 77.5955 } });
  });
});

describe('trips window-too-large error', () => {
  it('surfaces the server message so we never show it as success', () => {
    expect(() => mapTrips({ code: 2005, message: 'The max query time range is 2592000' })).toThrow(CloudError);
    expect(() => mapTrips({ code: 2005, message: 'The max query time range is 2592000' })).toThrow('max query');
  });
});

describe('alert types', () => {
  it('maps fence, speed-limit and anti-theft events the service sends', () => {
    const events = mapEvents({
      events: [
        { id: 'f1', type: 'fence', event: 'exit', action: 'track', timestamp: 5 },
        { id: 'f2', type: 'fence', event: 'entry', action: 'track', timestamp: 4 },
        { id: 's1', type: 'ultraSpeedLimit', timestamp: 3 },
        { id: 'a1', type: 'alarm', name: 'Anti-theft alarm', code: 'vibration', timestamp: 2 },
      ],
    });
    expect(events.map((e) => [e.type, e.title])).toEqual([
      ['geofence', 'Left geofence'],
      ['geofence', 'Entered geofence'],
      ['speeding', 'Over the speed limit'],
      ['impact', 'Anti-theft alarm'],
    ]);
  });
});
