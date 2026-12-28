/**
 * The Journal feed: trips, parking stays and driving alerts merged into one
 * time-ordered list, grouped by day. Pure display logic over data the app
 * already holds; nothing is fetched or stored.
 */
import type { Alert } from './alerts';
import { ROUTINE_TYPES } from './alerts';
import type { ParkedSpot } from './parking';
import { startOfDay } from './trips';
import type { Trip } from '@/model/types';

export type JournalKind = 'trip' | 'parking' | 'alert';
export type JournalFilter = 'all' | 'trips' | 'parking' | 'alerts';

export type JournalItem =
  | { kind: 'trip'; id: string; ts: number; trip: Trip }
  | { kind: 'parking'; id: string; ts: number; spot: ParkedSpot }
  | { kind: 'alert'; id: string; ts: number; alert: Alert };

export interface JournalDay {
  dayTs: number;
  items: JournalItem[];
  trips: number;
  distanceKm: number;
  parkings: number;
  alerts: number;
}

const KIND_OF: Record<Exclude<JournalFilter, 'all'>, JournalKind> = { trips: 'trip', parking: 'parking', alerts: 'alert' };

/**
 * Merge the sources inside [from, to), newest first, keeping only the kinds the filter allows.
 * "All" shows trips and parking; alerts only appear under their own Alerts filter.
 */
export function buildJournal(input: {
  trips: Trip[];
  spots: ParkedSpot[];
  alerts: Alert[];
  from: number;
  to: number;
  filter: JournalFilter;
}): JournalDay[] {
  const { trips, spots, alerts, from, to, filter } = input;
  const inRange = (ts: number) => ts >= from && ts < to;
  const want = (k: JournalKind) => (filter === 'all' ? k !== 'alert' : KIND_OF[filter] === k);
  const items: JournalItem[] = [];
  if (want('trip')) for (const trip of trips) if (inRange(trip.startTs)) items.push({ kind: 'trip', id: `trip:${trip.id}`, ts: trip.startTs, trip });
  if (want('parking')) for (const spot of spots) if (inRange(spot.since)) items.push({ kind: 'parking', id: `park:${spot.id}`, ts: spot.since, spot });
  if (want('alert')) {
    for (const alert of alerts) {
      if (ROUTINE_TYPES.includes(alert.type) || !inRange(alert.ts)) continue;
      items.push({ kind: 'alert', id: `alert:${alert.id}`, ts: alert.ts, alert });
    }
  }
  items.sort((a, b) => b.ts - a.ts);

  const days = new Map<number, JournalDay>();
  for (const item of items) {
    const dayTs = startOfDay(item.ts);
    let day = days.get(dayTs);
    if (!day) {
      day = { dayTs, items: [], trips: 0, distanceKm: 0, parkings: 0, alerts: 0 };
      days.set(dayTs, day);
    }
    day.items.push(item);
    if (item.kind === 'trip') {
      day.trips += 1;
      day.distanceKm += item.trip.distanceKm;
    } else if (item.kind === 'parking') day.parkings += 1;
    else day.alerts += 1;
  }
  return [...days.values()].sort((a, b) => b.dayTs - a.dayTs);
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** The day header's facts: "61 km · 2 trips", or "1 stop · 2 alerts" on a day without driving. */
export function daySummary(day: JournalDay): string {
  const parts: string[] = [];
  if (day.trips > 0) parts.push(`${Math.round(day.distanceKm)} km`, plural(day.trips, 'trip'));
  else if (day.parkings > 0) parts.push(plural(day.parkings, 'stop'));
  if (day.alerts > 0) parts.push(plural(day.alerts, 'alert'));
  return parts.join(' · ');
}

/**
 * One sentence about a trip, from numbers the trip already carries.
 * "You drove 61 km in 1 h 32 min, with 2 sudden brakes."
 */
export function tripNarrative(t: Trip, durationLabel: string): string {
  const km = t.distanceKm >= 10 ? Math.round(t.distanceKm) : Math.round(t.distanceKm * 10) / 10;
  const bits: string[] = [];
  const n = (count: number | null, one: string, many: string) => {
    if (count && count > 0) bits.push(`${count} ${count === 1 ? one : many}`);
  };
  n(t.suddenBrakes, 'sudden brake', 'sudden brakes');
  n(t.suddenAccels, 'sudden acceleration', 'sudden accelerations');
  n(t.speedings, 'speeding event', 'speeding events');
  n(t.sharpTurns, 'sharp turn', 'sharp turns');
  const head = `You drove ${km} km in ${durationLabel}`;
  if (bits.length === 0) return `${head}, with no driving events.`;
  const list = bits.length === 1 ? bits[0] : `${bits.slice(0, -1).join(', ')} and ${bits[bits.length - 1]}`;
  return `${head}, with ${list}.`;
}
