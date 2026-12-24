/**
 * Deterministic demo data shaped like the VW cloud's output: ~60 days of
 * commutes, errands and weekend runs around Bengaluru, with refuels.
 * Same seed → same data, so screenshots and tests are stable.
 */
import type { CarEvent, CarEventType, Expense, FuelFill, GeoPoint, Place, SeriesPoint, Trip } from '@/model/types';

import { vehicleInfo } from '@/domain/vehicle';

import type { CarSnapshot, CarSource } from './types';

const DAY = 24 * 60 * 60 * 1000;
const MIN = 60 * 1000;
/** Tank size when the demo car's model has none listed. */
const DEFAULT_TANK_L = 45;
const PRICE_PAISE = 9_480;

const PLACES = {
  // Public landmarks in Bengaluru, nobody's real home or office.
  home: { label: 'Home', lat: 12.979, lon: 77.5955 },
  office: { label: 'Office', lat: 12.9539, lon: 77.644 },
  gym: { label: 'Gym', lat: 12.9855, lon: 77.6055 },
  mall: { label: 'Mall', lat: 12.9346, lon: 77.6113 },
  lake: { label: 'Lake', lat: 12.983, lon: 77.62 },
  airport: { label: 'Airport', lat: 13.1986, lon: 77.7066 },
  hoskote: { label: 'Hoskote', lat: 13.0707, lon: 77.7982 },
} satisfies Record<string, Place>;

interface Leg {
  from: Place;
  to: Place;
  km: number;
  highway: boolean;
  hour: number;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function legsForDay(date: Date, rand: () => number): Leg[] {
  const dow = date.getDay();
  const { home, office, gym, mall, lake, airport, hoskote } = PLACES;
  if (dow >= 1 && dow <= 5) {
    const legs: Leg[] = [
      { from: home, to: office, km: 7.8, highway: false, hour: 8.6 },
      { from: office, to: home, km: 8.3, highway: false, hour: 18.8 },
    ];
    if (rand() < 0.35) legs.push({ from: home, to: gym, km: 2.6, highway: false, hour: 20.2 });
    if (rand() < 0.35 && legs.length === 3) legs.push({ from: gym, to: home, km: 2.7, highway: false, hour: 21.4 });
    return legs;
  }
  const r = rand();
  if (r < 0.3) {
    return [
      { from: home, to: airport, km: 31.5, highway: true, hour: 10.5 },
      { from: airport, to: home, km: 32.2, highway: true, hour: 17 },
    ];
  }
  if (r < 0.45) {
    return [
      { from: home, to: hoskote, km: 27.4, highway: true, hour: 9.5 },
      { from: hoskote, to: home, km: 27.9, highway: true, hour: 13.5 },
    ];
  }
  if (r < 0.85) {
    return [
      { from: home, to: mall, km: 3.9, highway: false, hour: 12 },
      { from: mall, to: lake, km: 6.8, highway: false, hour: 17.5 },
      { from: lake, to: home, km: 9.6, highway: false, hour: 20.5 },
    ];
  }
  return [];
}

/** Demo cars to try the app with, one per model family (Skoda India-style strings, as the account would send them). */
export const DEMO_CARS = {
  slavia: { model: 'Slavia', variant: 'Slavia Style MT', engine: '1.0 TSI', gearbox: '6-speed manual', colour: 'Crystal Blue' },
  slaviaMc: { model: 'Slavia', variant: 'Slavia Monte Carlo 1.5 TSI DSG', engine: '1.5 TSI', gearbox: '7-speed DSG', colour: 'Tornado Red' },
  kushaq: { model: 'Kushaq', variant: 'Kushaq Prestige AT', engine: '1.0 TSI', gearbox: '6-speed automatic', colour: 'Honey Orange' },
  kylaq: { model: 'Kylaq', variant: 'Kylaq Signature MT', engine: '1.0 TSI', gearbox: '6-speed manual', colour: 'Olive Gold' },
  kodiaq: { model: 'Kodiaq', variant: 'Kodiaq L&K', engine: '2.0 TSI', gearbox: '7-speed DSG', colour: 'Moon White' },
  octavia: { model: 'Octavia', variant: 'Octavia L&K', engine: '2.0 TSI', gearbox: '7-speed DSG', colour: 'Brilliant Silver' },
} as const;

export type DemoCar = keyof typeof DEMO_CARS;

export const DEMO_CAR_LABELS: Record<DemoCar, string> = {
  slavia: 'Slavia',
  slaviaMc: 'Slavia Monte Carlo',
  kushaq: 'Kushaq',
  kylaq: 'Kylaq',
  kodiaq: 'Kodiaq',
  octavia: 'Octavia',
};

export interface MockData {
  snapshot: CarSnapshot;
  fills: FuelFill[];
  expenses: Expense[];
}

export function generateMockData(now: number, seed = 7, car: DemoCar = 'slavia'): MockData {
  const rand = mulberry32(seed);
  const TANK_L = vehicleInfo({ ...DEMO_CARS[car] }).spec.tankL ?? DEFAULT_TANK_L;
  const days = 60;
  const trips: Trip[] = [];
  const events: CarEvent[] = [];
  const fills: FuelFill[] = [];
  let odometer = 14_180;
  let fuelPct = 88;

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  for (let d = days; d >= 0; d--) {
    const date = new Date(today.getTime() - d * DAY);
    for (const leg of legsForDay(date, rand)) {
      const startTs = date.getTime() + leg.hour * 60 * MIN + Math.round(rand() * 20) * MIN;
      if (startTs > now - 30 * MIN) continue;

      // Refuel before the trip if running low (Saturday-morning habit not required).
      if (fuelPct < 20) {
        const litres = Math.round(((95 - fuelPct) / 100) * TANK_L * 10) / 10;
        const fillTs = startTs - 25 * MIN;
        fills.push({
          id: `fill-${fillTs}`,
          ts: fillTs,
          litres,
          amountPaise: Math.round(litres * PRICE_PAISE),
          odometerKm: Math.round(odometer),
          full: true,
          station: rand() < 0.5 ? 'IndianOil, Indiranagar' : 'HP, Domlur',
        });
        fuelPct = 95;
      }

      const km = Math.round(leg.km * (0.95 + rand() * 0.1) * 10) / 10;
      const avg = leg.highway ? 52 + rand() * 18 : 21 + rand() * 9;
      const drivingS = Math.round((km / avg) * 3600);
      const idleS = Math.round(drivingS * (leg.highway ? 0.04 : 0.12 + rand() * 0.1));
      const kmpl = leg.highway ? 17 + rand() * 2.5 : 12.5 + rand() * 2.5;
      const usedPct = (km / kmpl / TANK_L) * 100;
      const brakes = leg.highway ? (rand() < 0.3 ? 1 : 0) : Math.floor(rand() * 3);
      const score = Math.round(Math.min(98, Math.max(55, 88 - brakes * 6 + (rand() - 0.5) * 12)));
      const endTs = startTs + (drivingS + idleS) * 1000;
      // Separate stream so adding event kinds didn't reshuffle the trips above.
      const extra = mulberry32(Math.floor(startTs / MIN));
      const accels = leg.highway ? (extra() < 0.4 ? 1 : 0) : Math.floor(extra() * 3);
      const speedings = leg.highway ? Math.floor(extra() * 4) : extra() < 0.15 ? 1 : 0;
      const turns = leg.highway ? 0 : Math.floor(extra() * 2);

      const trip: Trip = {
        id: `trip-${startTs}`,
        source: 'mock',
        startTs,
        endTs,
        distanceKm: km,
        driverScore: score,
        maxSpeedKmh: Math.round(leg.highway ? 92 + rand() * 24 : 48 + rand() * 22),
        avgSpeedKmh: Math.round(avg),
        idleS,
        drivingS,
        startOdometerKm: Math.round(odometer),
        endOdometerKm: Math.round(odometer + km),
        startFuelPct: Math.round(fuelPct * 10) / 10,
        endFuelPct: Math.round((fuelPct - usedPct) * 10) / 10,
        suddenBrakes: brakes,
        suddenAccels: accels,
        speedings,
        sharpTurns: turns,
        start: leg.from,
        end: leg.to,
      };
      trips.push(trip);
      odometer += km;
      fuelPct -= usedPct;

      events.push({ id: `on-${startTs}`, ts: startTs, type: 'engine_on', title: 'Engine on', location: leg.from });
      const driving: [CarEventType, string, number][] = [
        ['sudden_brake', 'Sudden brake', brakes],
        ['sudden_accel', 'Sudden acceleration', accels],
        ['speeding', 'Speeding', speedings],
        ['sharp_turn', 'Sharp turn', turns],
      ];
      for (const [type, title, count] of driving) {
        for (let i = 0; i < count; i++) {
          const f = Math.min(0.95, Math.max(0.05, extra()));
          const ts = startTs + Math.round(f * drivingS * 1000);
          events.push({ id: `${type}-${ts}`, ts, type, title, location: along(leg.from, leg.to, f) });
        }
      }
      events.push({ id: `off-${endTs}`, ts: endTs, type: 'engine_off', title: 'Engine off', location: leg.to });
    }
  }

  // Leave the latest refuel unlogged so the "Filled up?" prompt has something to show.
  if (fills.length > 1) fills.pop();

  const last = trips[trips.length - 1];
  const batteryHistory: SeriesPoint[] = [];
  for (let d = 30; d >= 0; d--) {
    const dip = d === 9 ? -0.25 : 0;
    batteryHistory.push({ ts: today.getTime() - d * DAY + 6 * 60 * MIN, value: round2(12.52 + rand() * 0.14 + dip) });
  }

  const expenses: Expense[] = [
    { id: 'exp-wash', ts: now - 4 * DAY, category: 'wash', amountPaise: 45_000, note: 'Foam wash' },
    { id: 'exp-toll', ts: now - 10 * DAY, category: 'toll', amountPaise: 13_500, note: 'Highway toll' },
    { id: 'exp-park', ts: now - 6 * DAY, category: 'parking', amountPaise: 6_000, note: 'Mall parking' },
    { id: 'exp-service', ts: now - 48 * DAY, category: 'service', amountPaise: 642_000, note: '1st year service' },
  ];

  return {
    snapshot: {
      profile: {
        ...DEMO_CARS[car],
        regNo: 'KA01AB0000',
        vin: 'DEMO0000000000001',
        connectedSince: now - 410 * DAY,
        insuranceExpiry: now + 41 * DAY,
        pucExpiry: now + 12 * DAY,
        warrantyEnd: now + 640 * DAY,
        servicePlanEnd: now + 320 * DAY,
      },
      telemetry: {
        ts: now - 7 * MIN,
        source: 'mock',
        engineOn: false,
        fuelPct: Math.round(fuelPct),
        odometerKm: Math.round(odometer),
        speedKmh: 0,
        rpm: 0,
        coolantC: 88,
        intakeAirC: 34,
        engineLoadPct: 0,
        batteryV: batteryHistory[batteryHistory.length - 1].value,
        milOn: false,
        distanceWithMilKm: 0,
        distanceSinceDtcClearKm: 6_412,
        signalBars: 4,
      },
      trips,
      events,
      parking: last ? { location: last.end, since: last.endTs, source: 'mock' } : null,
      batteryHistory,
    },
    fills,
    expenses,
  };
}

/** A point a fraction of the way along the straight line between two places. */
function along(a: GeoPoint, b: GeoPoint, f: number): GeoPoint {
  return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Demo source for one sample car. Simulates network latency so loading states are visible in demo mode. */
export function mockSourceFor(car: DemoCar = 'slavia'): CarSource {
  return {
    id: 'mock',
    async fetchSnapshot(now) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      return generateMockData(now, 7, car).snapshot;
    },
  };
}

export const mockSource: CarSource = mockSourceFor('slavia');
