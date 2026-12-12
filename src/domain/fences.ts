/**
 * Geofences and time fences checked on the phone against synced trips, so
 * nothing is written to VW's cloud. Alerts are only as fresh as the last sync.
 */
import type { GeoPoint, Trip } from '@/model/types';

import type { Alert } from './alerts';

export interface Geofence {
  id: string;
  name: string;
  center: GeoPoint;
  radiusKm: number;
  enabled: boolean;
  /** Only trips after this raise alerts, so a new fence doesn't replay history. */
  createdTs: number;
}

export interface TimeFence {
  id: string;
  name: string;
  /** Minutes after local midnight. An end before the start runs past midnight. */
  startMin: number;
  endMin: number;
  /** Days the window starts on, 0 = Sunday … 6 = Saturday. */
  days: number[];
  enabled: boolean;
  createdTs: number;
}

/** The radius choices offered: the official app's 1–30 km, plus 50 km for leaving the city. */
export const GEOFENCE_RADII_KM = [1, 2, 5, 10, 30, 50];
export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

export interface CentreOption {
  key: string;
  label: string;
  point: GeoPoint;
}

/**
 * Places to centre a geofence on: where the car is parked, then the places
 * trips most often start or end, merged when within ~300 m of each other.
 */
export function centreOptions(trips: Trip[], parked: GeoPoint | null, limit = 5): CentreOption[] {
  const out: CentreOption[] = parked && known(parked) ? [{ key: 'parked', label: 'Where the car is parked', point: parked }] : [];
  const places: { label?: string; point: GeoPoint; count: number }[] = [];
  for (const p of trips.flatMap((t) => [t.start, t.end])) {
    if (!known(p)) continue;
    const near = places.find((x) => distanceKm(x.point, p) < 0.3);
    if (near) {
      near.count += 1;
      near.label ??= p.label;
    } else places.push({ label: p.label, point: { lat: p.lat, lon: p.lon }, count: 1 });
  }
  for (const p of places.sort((a, b) => b.count - a.count).slice(0, limit)) {
    if (out.some((o) => distanceKm(o.point, p.point) < 0.3)) continue;
    out.push({
      key: `${p.point.lat.toFixed(4)},${p.point.lon.toFixed(4)}`,
      label: p.label ?? `${p.point.lat.toFixed(3)}, ${p.point.lon.toFixed(3)}`,
      point: p.point,
    });
  }
  return out;
}

/** Great-circle distance in km. */
export function distanceKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function known(p: GeoPoint): boolean {
  return p.lat !== 0 || p.lon !== 0;
}

/** A trip that starts inside the fence and ends outside it means the car left. */
export function geofenceAlerts(fences: Geofence[], trips: Trip[]): Alert[] {
  const out: Alert[] = [];
  for (const f of fences) {
    if (!f.enabled) continue;
    for (const t of trips) {
      if (t.startTs < f.createdTs || !known(t.start) || !known(t.end)) continue;
      const away = distanceKm(f.center, t.end);
      if (distanceKm(f.center, t.start) <= f.radiusKm && away > f.radiusKm) {
        out.push({
          id: `geofence@${f.id}@${t.id}`,
          ts: t.startTs,
          type: 'geofence',
          title: `Your car left ${f.name}`,
          detail: `The trip ended ${away.toFixed(1)} km away.`,
          location: t.end,
          origin: 'pitstop',
          tripId: t.id,
        });
      }
    }
  }
  return out;
}

/** Whether `ts` falls inside the fence's window (in local time). */
export function inTimeWindow(ts: number, f: Pick<TimeFence, 'startMin' | 'endMin' | 'days'>): boolean {
  const d = new Date(ts);
  const min = d.getHours() * 60 + d.getMinutes();
  const day = d.getDay();
  if (f.startMin === f.endMin) return f.days.includes(day);
  if (f.startMin < f.endMin) return min >= f.startMin && min < f.endMin && f.days.includes(day);
  // Overnight: the part before midnight belongs to today, the part after to yesterday's window.
  if (min >= f.startMin) return f.days.includes(day);
  return min < f.endMin && f.days.includes((day + 6) % 7);
}

/** A trip that starts inside a time window means the car was driven when it shouldn't be. */
export function timeFenceAlerts(fences: TimeFence[], trips: Trip[]): Alert[] {
  const out: Alert[] = [];
  for (const f of fences) {
    if (!f.enabled) continue;
    for (const t of trips) {
      if (t.startTs < f.createdTs || !inTimeWindow(t.startTs, f)) continue;
      out.push({
        id: `timefence@${f.id}@${t.id}`,
        ts: t.startTs,
        type: 'timefence',
        title: `Driven during ${f.name}`,
        detail: `Started at ${formatClock(minuteOfDay(t.startTs))}, inside your ${formatClock(f.startMin)}–${formatClock(f.endMin)} window.`,
        location: known(t.start) ? t.start : undefined,
        origin: 'pitstop',
        tripId: t.id,
      });
    }
  }
  return out;
}

function minuteOfDay(ts: number): number {
  const d = new Date(ts);
  return d.getHours() * 60 + d.getMinutes();
}

const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Every day", "Weekdays", "Weekends", or "Mon, Wed, Fri". */
export function describeDays(days: number[]): string {
  const set = [...new Set(days)].sort((a, b) => a - b);
  if (set.length === 7) return 'Every day';
  if (set.join() === '1,2,3,4,5') return 'Weekdays';
  if (set.join() === '0,6') return 'Weekends';
  return set.map((d) => DAY_SHORT[d]).join(', ');
}

/** 1380 → "23:00". */
export function formatClock(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** "23:00", "6:30", "0630" → minutes after midnight; null when not a time. */
export function parseClock(text: string): number | null {
  const m = /^\s*(\d{1,2})\s*[:.]?\s*(\d{2})\s*$/.exec(text);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}
