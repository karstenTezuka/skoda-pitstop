/**
 * The alerts feed: events the cloud reports plus alerts Pitstop works out itself
 * from telemetry and trips, so they work even without VW's alert service.
 * Pure functions; ids are stable so re-running never duplicates an alert.
 */
import type { CarEvent, CarEventType, DoorStatus, GeoPoint, Telemetry, Trip } from '@/model/types';

import { formatTime } from './format';

import { batteryStatus } from './battery';
import { startOfWeek } from './trips';
import { FUEL_LOW_PCT } from './warnings';

export interface Alert {
  id: string;
  ts: number;
  type: CarEventType;
  title: string;
  detail?: string;
  location?: GeoPoint;
  /** 'cloud' = reported by the car's telematics; 'pitstop' = worked out on this phone. */
  origin: 'cloud' | 'pitstop';
  /** Trip the alert belongs to, when there is one. */
  tripId?: string;
}

/** An idle stretch longer than this in one trip raises an alert. */
export const IDLE_ALERT_S = 10 * 60;
export const DEFAULT_SPEED_LIMIT_KMH = 100;

const DAY = 24 * 60 * 60 * 1000;

export interface ComputeInput {
  trips: Trip[];
  telemetry: Telemetry | null;
  speedLimitKmh: number;
}

/** Alerts derived from trips and the latest telemetry, newest first. */
export function computedAlerts({ trips, telemetry, speedLimitKmh }: ComputeInput): Alert[] {
  const out: Alert[] = [];
  // One low-fuel alert per episode: keyed by the end of the last trip that still finished above
  // the line, so the trip that crossed it and a telemetry reading before that trip syncs share an id.
  let lastAboveTs: number | 'start' = 'start';
  for (const t of [...trips].sort((a, b) => a.startTs - b.startTs)) {
    if (t.maxSpeedKmh > speedLimitKmh) {
      out.push({
        id: `speeding@${t.id}`,
        ts: t.endTs,
        type: 'speeding',
        title: `Speeding: ${t.maxSpeedKmh} km/h`,
        detail: `${t.maxSpeedKmh - speedLimitKmh} km/h over your ${speedLimitKmh} km/h limit${t.driverScore != null ? `. Score ${t.driverScore}` : ''}.`,
        origin: 'pitstop',
        tripId: t.id,
      });
    }
    if (t.idleS >= IDLE_ALERT_S) {
      out.push({
        id: `idle@${t.id}`,
        ts: t.endTs,
        type: 'idle',
        title: `Engine idled ${Math.round(t.idleS / 60)} min`,
        detail: 'Idling on this trip burned fuel without moving.',
        origin: 'pitstop',
        tripId: t.id,
      });
    }
    if (t.startFuelPct != null && t.endFuelPct != null && t.startFuelPct >= FUEL_LOW_PCT && t.endFuelPct < FUEL_LOW_PCT) {
      out.push({
        id: `low_fuel@${lastAboveTs}`,
        ts: t.endTs,
        type: 'low_fuel',
        title: `Fuel low: ${Math.round(t.endFuelPct)}%`,
        detail: 'Down below 15% after this trip. Plan a fill-up soon.',
        location: hasPoint(t.end) ? t.end : undefined,
        origin: 'pitstop',
        tripId: t.id,
      });
    }
    if (t.endFuelPct != null && t.endFuelPct >= FUEL_LOW_PCT) lastAboveTs = t.endTs;
  }

  if (telemetry && telemetry.ts > 0) {
    // Low fuel seen before the crossing trip syncs: same episode id, so it notifies once.
    const id = `low_fuel@${lastAboveTs}`;
    if (telemetry.fuelPct != null && telemetry.fuelPct < FUEL_LOW_PCT && !out.some((a) => a.id === id)) {
      out.push({
        id,
        ts: telemetry.ts,
        type: 'low_fuel',
        title: `Fuel low: ${Math.round(telemetry.fuelPct)}%`,
        detail: 'Plan a fill-up soon.',
        origin: 'pitstop',
      });
    }
    if (telemetry.batteryV != null && !telemetry.engineOn && batteryStatus(telemetry.batteryV, false).severity === 'critical') {
      out.push({
        // At most once a week while it stays low.
        id: `low_battery@${startOfWeek(telemetry.ts)}`,
        ts: telemetry.ts,
        type: 'low_battery',
        title: `Battery low: ${telemetry.batteryV.toFixed(1)} V`,
        detail: 'This low a resting voltage can stop the car starting. A 20-minute drive helps.',
        origin: 'pitstop',
      });
    }
    out.push(...cabinAlerts(telemetry));
  }
  return out.sort((a, b) => b.ts - a.ts);
}

/** A run of same-type alerts close together, shown as one row. */
export interface AlertRun {
  id: string;
  type: CarEventType;
  /** Newest first, as in the feed. */
  alerts: Alert[];
  firstTs: number;
  lastTs: number;
}

/** Alerts of one type within this gap of each other count as one run (one drive's worth of speeding). */
export const RUN_GAP_MS = 30 * 60 * 1000;

/**
 * Folds a newest-first list into runs: consecutive alerts of the same type, each within RUN_GAP_MS of
 * the previous one. A burst of 20 speeding alerts on one drive becomes one row instead of 20.
 */
export function groupRuns(alerts: Alert[]): AlertRun[] {
  const runs: AlertRun[] = [];
  for (const a of alerts) {
    const last = runs[runs.length - 1];
    if (last && last.type === a.type && last.firstTs - a.ts <= RUN_GAP_MS) {
      last.alerts.push(a);
      last.firstTs = a.ts;
    } else {
      runs.push({ id: a.id, type: a.type, alerts: [a], firstTs: a.ts, lastTs: a.ts });
    }
  }
  return runs;
}

/** Names of the openings the car reports as open. */
export function openDoors(doors: DoorStatus): string[] {
  const names: [keyof DoorStatus, string][] = [
    ['driver', 'driver door'],
    ['passenger', 'passenger door'],
    ['rearLeft', 'rear left door'],
    ['rearRight', 'rear right door'],
    ['boot', 'boot'],
    ['bonnet', 'bonnet'],
  ];
  return names.filter(([k]) => doors[k] === true).map(([, n]) => n);
}

/**
 * Alerts from the eSIM car's own body flags: theft, impact, and a door left open while parked.
 * One alert per reading (keyed by its timestamp), so each one notifies once.
 */
function cabinAlerts(t: Telemetry): Alert[] {
  const c = t.cabin;
  if (!c) return [];
  const out: Alert[] = [];
  if (c.theft && c.theft !== 'normal') {
    out.push({ id: `theft@${t.ts}`, ts: t.ts, type: 'impact', title: 'Theft alert', detail: `The car reports: ${c.theft}.`, origin: 'cloud' });
  }
  if (c.impact && c.impact !== 'normal') {
    out.push({ id: `impact@${t.ts}`, ts: t.ts, type: 'impact', title: 'Impact detected', detail: `The car reports: ${c.impact}.`, origin: 'cloud' });
  }
  const open = openDoors(c.doors);
  if (!t.engineOn && open.length > 0) {
    const list = open.join(', ');
    out.push({
      id: `door_open@${t.ts}`,
      ts: t.ts,
      type: 'alarm',
      title: open.length === 1 ? `${list[0].toUpperCase()}${list.slice(1)} open` : 'Doors open',
      detail: `Parked with the ${list} open.`,
      origin: 'cloud',
    });
  }
  return out;
}

function hasPoint(p: GeoPoint): boolean {
  return p.lat !== 0 || p.lon !== 0;
}

export function eventToAlert(e: CarEvent): Alert {
  return { id: e.id, ts: e.ts, type: e.type, title: e.title, ...(e.detail ? { detail: e.detail } : {}), location: e.location, origin: 'cloud' };
}

/** Cloud events and computed alerts in one newest-first list. */
export function alertFeed(events: CarEvent[], computed: Alert[]): Alert[] {
  return [...events.map(eventToAlert), ...computed].sort((a, b) => b.ts - a.ts);
}

/** Alert types that notify unless the owner turns them off. */
const ON_BY_DEFAULT: readonly CarEventType[] = [
  'low_fuel',
  'low_battery',
  'tow',
  'impact',
  'dongle_removed',
  'geofence',
  'timefence',
];

export function alertEnabled(type: CarEventType, prefs: Partial<Record<CarEventType, boolean>>): boolean {
  return prefs[type] ?? ON_BY_DEFAULT.includes(type);
}

/** How far back an alert can still be "new" (a trip synced late still notifies). */
export const ALERT_LOOKBACK_MS = 30 * DAY;

export interface AlertMarker {
  /** Alerts at or before this are history; null until the first sync. */
  baselineTs: number | null;
  /** Ids already handled, with the alert's time, kept for the lookback window. */
  seen: Record<string, number>;
}

/**
 * Alerts to notify about: after the baseline, not seen before, and switched on.
 * Ids rather than a time cut-off, so a trip that syncs late still notifies.
 * With no baseline (first run) nothing is sent, so history doesn't flood in.
 */
export function alertsToNotify(alerts: Alert[], marker: AlertMarker, prefs: Partial<Record<CarEventType, boolean>>): Alert[] {
  const { baselineTs } = marker;
  if (baselineTs == null) return [];
  return alerts
    .filter((a) => a.ts > baselineTs && !(a.id in marker.seen) && alertEnabled(a.type, prefs))
    .sort((a, b) => a.ts - b.ts);
}

/**
 * The marker after handling `alerts`. Seen ids are dropped only once they're
 * older than the baseline, not when they leave the feed, so an alert that
 * disappears (fence turned off, limit changed) and comes back isn't re-sent.
 */
export function advanceMarker(alerts: Alert[], marker: AlertMarker, now: number): AlertMarker {
  const baselineTs = Math.max(marker.baselineTs ?? now, now - ALERT_LOOKBACK_MS);
  const seen: Record<string, number> = {};
  for (const [id, ts] of Object.entries(marker.seen)) if (ts > baselineTs) seen[id] = ts;
  for (const a of alerts) if (a.ts > baselineTs) seen[a.id] = a.ts;
  return { baselineTs, seen };
}

/** Security events that should break through Focus (iOS time-sensitive). */
export const URGENT_TYPES: readonly CarEventType[] = ['tow', 'impact', 'dongle_removed'];

/** Routine events kept out of the feed's "All" view and the unread count. */
export const ROUTINE_TYPES: readonly CarEventType[] = ['engine_on', 'engine_off'];

/** Notification categories (iOS action buttons). No ":" or "-" in ids. */
export const NOTIFICATION_CATEGORY = { fence: 'pitstopFence', trip: 'pitstopTrip', reminder: 'pitstopReminder' } as const;

export interface PlannedAlertNotification {
  title: string;
  /** Bold line between title and body: route and time, when there's a trip. */
  subtitle?: string;
  body: string;
  /** In-app route opened when the notification is tapped. */
  url: string;
  urgent: boolean;
  category?: string;
  /** The alert, for "That was me". */
  alertId?: string;
}

/** Where tapping an alert should go: its trip when it has one, else the alerts feed. */
export function alertUrl(a: Alert): string {
  return a.tripId ? `/trips/${a.tripId}` : '/trips/alerts';
}

/** Text for VW's own alerts, which arrive with a name but no detail. */
const DEFAULT_BODY: Partial<Record<CarEventType, string>> = {
  tow: 'Your car is moving with the engine off. Check on it now.',
  impact: 'Your car sensed a knock or strong vibration while parked.',
  dongle_removed: 'The telematics device was unplugged. Car data has stopped.',
  geofence: 'Your car crossed a geofence set in the MySkoda app.',
  speeding: 'Your car reported going over its speed limit.',
};

/** "Indiranagar, Bengaluru" → "Indiranagar": the neighbourhood is enough on a Lock Screen. */
function shortPlace(label: string | undefined): string | null {
  return label ? label.split(',')[0].trim() : null;
}

/** "Indiranagar → HSR Layout · 9:10 PM"; just the time in privacy mode or without names. */
export function tripSubtitle(t: Trip, privacy: boolean): string {
  const time = formatTime(t.startTs);
  const from = shortPlace(t.start.label);
  const to = shortPlace(t.end.label);
  return !privacy && from && to ? `${from} → ${to} · ${time}` : `Trip at ${time}`;
}

export interface NotifyContext {
  trip(id: string): Trip | undefined;
  privacy: boolean;
}

/** How one alert reads as a notification. */
export function alertNotification(a: Alert, ctx: NotifyContext): PlannedAlertNotification {
  const trip = a.tripId ? ctx.trip(a.tripId) : undefined;
  const fence = a.type === 'geofence' || a.type === 'timefence';
  return {
    title: a.title,
    subtitle: trip ? tripSubtitle(trip, ctx.privacy) : undefined,
    body: a.detail ?? DEFAULT_BODY[a.type] ?? 'Open Skoda Pitstop for details.',
    url: alertUrl(a),
    urgent: URGENT_TYPES.includes(a.type),
    category: fence ? NOTIFICATION_CATEGORY.fence : trip ? NOTIFICATION_CATEGORY.trip : undefined,
    alertId: a.id,
  };
}

/**
 * Up to `max` individual notifications; more than that collapse into one summary
 * that opens the feed. Urgent alerts are never folded into the summary.
 */
export function notificationBatch(alerts: Alert[], ctx: NotifyContext, max = 3): PlannedAlertNotification[] {
  const urgent = alerts.filter((a) => URGENT_TYPES.includes(a.type));
  const rest = alerts.filter((a) => !URGENT_TYPES.includes(a.type));
  if (rest.length <= max) return [...urgent, ...rest].map((a) => alertNotification(a, ctx));
  const kinds = [...new Set(rest.map((a) => a.title))];
  return [
    ...urgent.map((a) => alertNotification(a, ctx)),
    {
      title: `${rest.length} new car alerts`,
      body: `${kinds.slice(0, 3).join(', ')}${kinds.length > 3 ? '…' : ''}`,
      url: '/trips/alerts',
      urgent: false,
    },
  ];
}

/** Alerts newer than the last visit to the feed, as counted on the bell (routine events excluded). */
export function unreadCount(alerts: Alert[], lastSeenTs: number | null, now: number, acknowledged: Record<string, number> = {}): number {
  if (lastSeenTs == null) return 0;
  return alerts.filter((a) => a.ts > lastSeenTs && a.ts <= now && !ROUTINE_TYPES.includes(a.type) && !(a.id in acknowledged)).length;
}
