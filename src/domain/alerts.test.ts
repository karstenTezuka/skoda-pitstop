import type { CarEvent, Telemetry, Trip } from '@/model/types';

import { alertNotification, advanceMarker, groupRuns, ALERT_LOOKBACK_MS, alertEnabled, alertFeed, alertsToNotify, alertUrl, computedAlerts, IDLE_ALERT_S, notificationBatch, unreadCount } from './alerts';

function trip(o: Partial<Trip> & { id: string; endTs: number }): Trip {
  return {
    source: 'cloud',
    startTs: o.endTs - 1_800_000,
    distanceKm: 8,
    driverScore: 80,
    maxSpeedKmh: 60,
    avgSpeedKmh: 30,
    idleS: 60,
    drivingS: 1200,
    startOdometerKm: null,
    endOdometerKm: null,
    startFuelPct: 40,
    endFuelPct: 38,
    suddenBrakes: 0,
    suddenAccels: null,
    speedings: null,
    sharpTurns: null,
    start: { lat: 13.0, lon: 77.5 },
    end: { lat: 12.97, lon: 77.61 },
    ...o,
  };
}

const telemetry: Telemetry = {
  ts: 10_000_000,
  source: 'cloud',
  engineOn: false,
  fuelPct: 40,
  odometerKm: 1000,
  speedKmh: 0,
  rpm: 0,
  coolantC: 80,
  intakeAirC: 30,
  engineLoadPct: 0,
  batteryV: 12.6,
  milOn: false,
  distanceWithMilKm: 0,
  distanceSinceDtcClearKm: 0,
  signalBars: 5,
};

describe('computedAlerts', () => {
  it('raises nothing for an ordinary drive', () => {
    expect(computedAlerts({ trips: [trip({ id: 'a', endTs: 1000 })], telemetry, speedLimitKmh: 100 })).toEqual([]);
  });

  it('flags speeding over the limit, long idle and fuel dropping below 15%', () => {
    const alerts = computedAlerts({
      trips: [
        trip({ id: 'fast', endTs: 1000, maxSpeedKmh: 112 }),
        trip({ id: 'idle', endTs: 2000, idleS: IDLE_ALERT_S }),
        trip({ id: 'fuel', endTs: 3000, startFuelPct: 16, endFuelPct: 13 }),
      ],
      telemetry,
      speedLimitKmh: 100,
    });
    expect(alerts.map((a) => a.id)).toEqual(['low_fuel@2000', 'idle@idle', 'speeding@fast']);
    expect(alerts[2]).toMatchObject({ title: 'Speeding: 112 km/h', detail: '12 km/h over your 100 km/h limit. Score 80.' });
    expect(alerts.every((a) => a.origin === 'pitstop')).toBe(true);
  });

  it('uses telemetry for low fuel and a weak resting battery', () => {
    const alerts = computedAlerts({ trips: [], telemetry: { ...telemetry, fuelPct: 9, batteryV: 11.8 }, speedLimitKmh: 100 });
    expect(alerts.map((a) => a.type).sort()).toEqual(['low_battery', 'low_fuel']);
    // Running engine: the voltage is the alternator's, not a weak battery.
    expect(computedAlerts({ trips: [], telemetry: { ...telemetry, engineOn: true, batteryV: 11.8 }, speedLimitKmh: 100 })).toEqual([]);
  });

  it('raises one low-fuel alert per episode, before and after the crossing trip syncs', () => {
    const before = [trip({ id: 'a', endTs: 1000, startFuelPct: 30, endFuelPct: 20 })];
    const low = { ...telemetry, ts: 5000, fuelPct: 12 };
    const early = computedAlerts({ trips: before, telemetry: low, speedLimitKmh: 100 });
    const crossing = trip({ id: 'b', endTs: 4000, startFuelPct: 20, endFuelPct: 12 });
    const late = computedAlerts({ trips: [...before, crossing], telemetry: low, speedLimitKmh: 100 });
    expect(early.map((a) => a.id)).toEqual(['low_fuel@1000']);
    expect(late.filter((a) => a.type === 'low_fuel').map((a) => a.id)).toEqual(['low_fuel@1000']);
    // After a refuel and a new drop, it's a new episode.
    const refuelled = [...before, crossing, trip({ id: 'c', endTs: 9000, startFuelPct: 90, endFuelPct: 85 }), trip({ id: 'd', endTs: 99_000, startFuelPct: 16, endFuelPct: 10 })];
    expect(computedAlerts({ trips: refuelled, telemetry: null, speedLimitKmh: 100 }).filter((a) => a.type === 'low_fuel').map((a) => a.id)).toEqual(['low_fuel@9000', 'low_fuel@1000']);
  });

  it('keeps ids stable across runs', () => {
    const input = { trips: [trip({ id: 'fast', endTs: 1000, maxSpeedKmh: 130 })], telemetry, speedLimitKmh: 100 };
    expect(computedAlerts(input)).toEqual(computedAlerts(input));
  });
});

const ctx = { trip: () => undefined, privacy: false };

describe('alert feed and notifications', () => {
  const events: CarEvent[] = [{ id: 'e1', ts: 1500, type: 'tow', title: 'Car being towed' }];
  const feed = alertFeed(events, computedAlerts({ trips: [trip({ id: 'fast', endTs: 1000, maxSpeedKmh: 130 })], telemetry: null, speedLimitKmh: 100 }));

  it('merges cloud and computed alerts newest first', () => {
    expect(feed.map((a) => [a.id, a.origin])).toEqual([
      ['e1', 'cloud'],
      ['speeding@fast', 'pitstop'],
    ]);
  });

  it('has sensible defaults the owner can override', () => {
    expect(alertEnabled('tow', {})).toBe(true);
    expect(alertEnabled('engine_on', {})).toBe(false);
    expect(alertEnabled('speeding', { speeding: true })).toBe(true);
    expect(alertEnabled('tow', { tow: false })).toBe(false);
  });

  it('notifies only new, enabled alerts, and nothing on the first run', () => {
    expect(alertsToNotify(feed, { baselineTs: null, seen: {} }, {})).toEqual([]);
    expect(alertsToNotify(feed, { baselineTs: 0, seen: {} }, {}).map((a) => a.id)).toEqual(['e1']);
    expect(alertsToNotify(feed, { baselineTs: 0, seen: {} }, { speeding: true }).map((a) => a.id)).toEqual(['speeding@fast', 'e1']);
    expect(alertsToNotify(feed, { baselineTs: 0, seen: { e1: 1500 } }, {})).toEqual([]);
  });

  it('still notifies a trip that synced after a newer event', () => {
    const now = 2000;
    // First sync saw only the tow event.
    const m1 = advanceMarker([feed[0]], { baselineTs: 0, seen: {} }, now);
    // The older speeding trip turns up later.
    expect(alertsToNotify(feed, m1, { speeding: true }).map((a) => a.id)).toEqual(['speeding@fast']);
  });

  it('starts from now on the first run and forgets ids past the lookback', () => {
    const now = ALERT_LOOKBACK_MS * 3;
    expect(advanceMarker(feed, { baselineTs: null, seen: {} }, now).baselineTs).toBe(now);
    const old = advanceMarker(feed, { baselineTs: 0, seen: { e1: 1500, 'speeding@fast': 1000 } }, now);
    expect(old).toEqual({ baselineTs: now - ALERT_LOOKBACK_MS, seen: {} });
  });

  it('remembers an alert that leaves the feed, so it is not re-sent when it returns', () => {
    const m1 = advanceMarker(feed, { baselineTs: 0, seen: {} }, 2000);
    const m2 = advanceMarker([], m1, 2100); // e.g. the fence was switched off
    expect(alertsToNotify(feed, m2, { speeding: true })).toEqual([]);
  });

  it('collapses a burst into one summary', () => {
    const many = Array.from({ length: 5 }, (_, i) => ({ ...feed[0], id: `x${i}` }));
    expect(notificationBatch(many.slice(0, 2), ctx)).toHaveLength(2);
    expect(notificationBatch(many.map((a) => ({ ...a, type: 'speeding' as const })), ctx)).toEqual([
      { title: '5 new car alerts', body: 'Car being towed', url: '/trips/alerts', urgent: false },
    ]);
  });
});

describe('notification presentation', () => {
  const base = { ts: 10, title: 'x', origin: 'cloud' as const };

  it('opens the trip when there is one, else the feed', () => {
    expect(alertUrl({ ...base, id: 'a', type: 'speeding', tripId: 't9' })).toBe('/trips/t9');
    expect(alertUrl({ ...base, id: 'b', type: 'tow' })).toBe('/trips/alerts');
  });

  it('marks security events time-sensitive and never folds them into a summary', () => {
    const tow = { ...base, id: 'tow1', type: 'tow' as const, title: 'Car being towed' };
    const routine = Array.from({ length: 4 }, (_, i) => ({ ...base, id: `s${i}`, type: 'speeding' as const, title: 'Speeding' }));
    const batch = notificationBatch([tow, ...routine], ctx);
    expect(batch[0]).toMatchObject({ title: 'Car being towed', urgent: true });
    expect(batch[1]).toMatchObject({ title: '4 new car alerts', urgent: false });
  });

  it('counts unread alerts since the feed was opened, ignoring engine on/off', () => {
    const alerts = [
      { ...base, id: '1', ts: 50, type: 'speeding' as const },
      { ...base, id: '2', ts: 60, type: 'engine_on' as const },
      { ...base, id: '3', ts: 5, type: 'tow' as const },
    ];
    expect(unreadCount(alerts, 20, 100)).toBe(1);
    expect(unreadCount(alerts, null, 100)).toBe(0);
  });
});

describe('notification copy', () => {
  const t = trip({ id: 't1', endTs: new Date(2026, 9, 23, 21, 47).getTime(), maxSpeedKmh: 105 });
  t.startTs = new Date(2026, 9, 23, 21, 10).getTime();
  t.start = { lat: 13.00, lon: 77.61, label: 'Indiranagar, Bengaluru' };
  t.end = { lat: 13.21, lon: 77.63, label: 'HSR Layout, Bengaluru' };
  const [speeding] = computedAlerts({ trips: [t], telemetry: null, speedLimitKmh: 100 });
  const tripCtx = { trip: (id: string) => (id === 't1' ? t : undefined), privacy: false };

  it('adds the route and time as a subtitle, and buttons for the trip', () => {
    expect(alertNotification(speeding, tripCtx)).toMatchObject({
      title: 'Speeding: 105 km/h',
      subtitle: 'Indiranagar → HSR Layout · 9:10 pm',
      body: '5 km/h over your 100 km/h limit. Score 80.',
      url: '/trips/t1',
      category: 'pitstopTrip',
    });
  });

  it('keeps place names off the Lock Screen in privacy mode', () => {
    expect(alertNotification(speeding, { ...tripCtx, privacy: true }).subtitle).toBe('Trip at 9:10 pm');
  });

  it('gives VW alerts useful text and fence alerts their buttons', () => {
    expect(alertNotification({ id: 'x', ts: 1, type: 'tow', title: 'Car being towed', origin: 'cloud' }, ctx).body).toContain('engine off');
    expect(alertNotification({ id: 'g', ts: 1, type: 'geofence', title: 'Left geofence', origin: 'cloud' }, ctx).category).toBe('pitstopFence');
  });
});

describe('eSIM cabin alerts', () => {
  const base: Telemetry = {
    ts: 1_000,
    source: 'cloud',
    engineOn: false,
    fuelPct: 80,
    odometerKm: 1,
    speedKmh: 0,
    rpm: 0,
    coolantC: null,
    intakeAirC: null,
    engineLoadPct: null,
    batteryV: 12.6,
    milOn: false,
    distanceWithMilKm: null,
    distanceSinceDtcClearKm: null,
    signalBars: 2,
    cabin: {
      doors: { driver: false, passenger: false, rearLeft: false, rearRight: false, boot: true, bonnet: false },
      ambientC: 24,
      acSetC: 20,
      acOn: false,
      blower: 0,
      gear: 1,
      theft: 'normal',
      impact: 'normal',
    },
  };

  it('warns about an opening left open while parked, not while driving', () => {
    const parked = computedAlerts({ trips: [], telemetry: base, speedLimitKmh: 100 });
    expect(parked.find((a) => a.id === 'door_open@1000')).toMatchObject({ title: 'Boot open' });
    const driving = computedAlerts({ trips: [], telemetry: { ...base, engineOn: true }, speedLimitKmh: 100 });
    expect(driving.some((a) => a.id.startsWith('door_open'))).toBe(false);
  });

  it('raises theft and impact flags only when not normal', () => {
    expect(computedAlerts({ trips: [], telemetry: base, speedLimitKmh: 100 }).some((a) => a.type === 'impact')).toBe(false);
    const flagged = computedAlerts({ trips: [], telemetry: { ...base, cabin: { ...base.cabin!, theft: 'stolen' } }, speedLimitKmh: 100 });
    expect(flagged.find((a) => a.id === 'theft@1000')).toMatchObject({ title: 'Theft alert', type: 'impact' });
  });
});

describe('groupRuns', () => {
  const a = (id: string, ts: number, type: 'speeding' | 'sudden_brake') => ({ id, ts, type, title: type, origin: 'cloud' as const });
  it('folds same-type alerts close together into one run, newest first', () => {
    const min = 60_000;
    const runs = groupRuns([a('1', 100 * min, 'speeding'), a('2', 95 * min, 'speeding'), a('3', 90 * min, 'sudden_brake'), a('4', 20 * min, 'speeding')]);
    expect(runs.map((r) => [r.type, r.alerts.length])).toEqual([
      ['speeding', 2],
      ['sudden_brake', 1],
      ['speeding', 1],
    ]);
    expect(runs[0]).toMatchObject({ firstTs: 95 * min, lastTs: 100 * min });
  });
});
