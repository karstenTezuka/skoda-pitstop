/**
 * Live tracking: the car's latest position and the trail of the drive in
 * progress, built from the hub's pushes. Pure functions.
 */
import type { LivePosition } from '@/cloud/mappers';
import type { GeoPoint } from '@/model/types';

import { distanceKm } from './fences';

/** Points closer than this to the last one add nothing to the trail. */
const MIN_STEP_KM = 0.01;
/** A jump faster than this between two fixes is a GPS glitch, not driving. */
const MAX_PLAUSIBLE_KMH = 250;
/** Keep the trail bounded on very long drives. */
export const TRAIL_LIMIT = 3000;

/** Adds a fix to the trail, skipping duplicates, tiny moves and impossible jumps. */
export function extendTrail(trail: LivePosition[], fix: LivePosition): LivePosition[] {
  const last = trail[trail.length - 1];
  if (last) {
    if (fix.ts <= last.ts) return trail;
    const km = distanceKm(last, fix);
    if (km < MIN_STEP_KM) return trail;
    const hours = (fix.ts - last.ts) / 3_600_000;
    if (hours > 0 && km / hours > MAX_PLAUSIBLE_KMH) return trail;
  }
  const next = [...trail, fix];
  return next.length > TRAIL_LIMIT ? next.slice(next.length - TRAIL_LIMIT) : next;
}

/** Length of the trail so far, km. */
export function trailKm(trail: GeoPoint[]): number {
  let km = 0;
  for (let i = 1; i < trail.length; i++) km += distanceKm(trail[i - 1], trail[i]);
  return km;
}

/** "Live", "Updated 40 s ago" or "Last seen 12 min ago", from the newest fix. */
export function freshness(fixTs: number | null, now: number): { label: string; live: boolean } {
  if (fixTs == null) return { label: 'No live position yet', live: false };
  const s = Math.max(0, Math.round((now - fixTs) / 1000));
  if (s < 30) return { label: 'Live', live: true };
  if (s < 120) return { label: `Updated ${s} s ago`, live: true };
  return { label: `Last seen ${Math.round(s / 60)} min ago`, live: false };
}

/** Compass point for a heading: 0 → "N", 95 → "E". */
export function compass(heading: number | null): string | null {
  if (heading == null) return null;
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round((((heading % 360) + 360) % 360) / 45) % 8];
}

function bearing(a: GeoPoint, b: GeoPoint): number {
  const r = Math.PI / 180;
  const y = Math.sin((b.lon - a.lon) * r) * Math.cos(b.lat * r);
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lon - a.lon) * r);
  return ((Math.atan2(y, x) / r) + 360) % 360;
}

/** The point `km` along a path (looping past its end), with the heading there. Used by the demo. */
export function pointAlong(path: GeoPoint[], km: number): GeoPoint & { heading: number } {
  const total = trailKm(path);
  let left = total > 0 ? ((km % total) + total) % total : 0;
  for (let i = 1; i < path.length; i++) {
    const seg = distanceKm(path[i - 1], path[i]);
    if (left <= seg || i === path.length - 1) {
      const f = seg > 0 ? Math.min(1, left / seg) : 0;
      const a = path[i - 1];
      const b = path[i];
      return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f, heading: bearing(a, b) };
    }
    left -= seg;
  }
  return { ...path[0], heading: 0 };
}

/** A made-up loop around Cubbon Park and MG Road, Bengaluru, for demo mode. */
export const DEMO_ROUTE: GeoPoint[] = [
  { lat: 12.979, lon: 77.5955 },
  { lat: 12.978, lon: 77.6 },
  { lat: 12.9755, lon: 77.607 },
  { lat: 12.9735, lon: 77.6195 },
  { lat: 12.9665, lon: 77.6175 },
  { lat: 12.9655, lon: 77.6075 },
  { lat: 12.9685, lon: 77.595 },
  { lat: 12.969, lon: 77.5905 },
  { lat: 12.973, lon: 77.5885 },
  { lat: 12.977, lon: 77.5905 },
  { lat: 12.979, lon: 77.5955 },
];
