/**
 * A trip's road route. VW's service only records where a trip starts and
 * ends, so the route is estimated: Apple Maps' driving alternatives between
 * those points, keeping the one whose length best matches the distance the
 * car actually logged. Pure functions; fetching and caching live elsewhere.
 */
import type { GeoPoint } from '@/model/types';

import { distanceKm } from './fences';

export interface TripRoute {
  tripId: string;
  /**
   * 'gps' = the path the car itself recorded (eSIM cars); 'road' = Apple Maps route;
   * 'straight' = routing failed, start→end line.
   */
  kind: 'gps' | 'road' | 'straight';
  points: GeoPoint[];
  /** Length of the chosen route, km. */
  distanceKm: number;
  fetchedTs: number;
}

export interface RouteOption {
  distanceKm: number;
  points: GeoPoint[];
}

/**
 * The alternative closest in length to what the car logged. Without a usable
 * logged distance, Apple's first (recommended) route.
 */
export function pickRoute(options: RouteOption[], loggedKm: number | null): RouteOption | null {
  if (options.length === 0) return null;
  if (loggedKm == null || loggedKm <= 0) return options[0];
  return options.reduce((best, o) => (Math.abs(o.distanceKm - loggedKm) < Math.abs(best.distanceKm - loggedKm) ? o : best));
}

/** How far a chosen route's length is from the logged distance, as a fraction (0.05 = 5 %). */
export function lengthMismatch(routeKm: number, loggedKm: number): number {
  return loggedKm > 0 ? Math.abs(routeKm - loggedKm) / loggedKm : 0;
}

/** Perpendicular distance from p to segment ab, in km (flat approximation, fine at city scale). */
function offsetKm(p: GeoPoint, a: GeoPoint, b: GeoPoint): number {
  const kx = 111.32 * Math.cos((a.lat * Math.PI) / 180);
  const ky = 110.57;
  const [px, py] = [(p.lon - a.lon) * kx, (p.lat - a.lat) * ky];
  const [bx, by] = [(b.lon - a.lon) * kx, (b.lat - a.lat) * ky];
  const len2 = bx * bx + by * by;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (px * bx + py * by) / len2));
  return Math.hypot(px - t * bx, py - t * by);
}

/** Douglas–Peucker: drops points that sit within `toleranceKm` of the line, keeping the ends. */
export function simplify(points: GeoPoint[], toleranceKm = 0.01): GeoPoint[] {
  if (points.length <= 2) return points;
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = keep[points.length - 1] = true;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop()!;
    let worst = -1;
    let worstD = toleranceKm;
    for (let k = i + 1; k < j; k++) {
      const d = offsetKm(points[k], points[i], points[j]);
      if (d > worstD) {
        worst = k;
        worstD = d;
      }
    }
    if (worst >= 0) {
      keep[worst] = true;
      stack.push([i, worst], [worst, j]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

/** Total length of a polyline, km. */
export function polylineKm(points: GeoPoint[]): number {
  let km = 0;
  for (let i = 1; i < points.length; i++) km += distanceKm(points[i - 1], points[i]);
  return km;
}

/** The fallback when no road route is available. */
export function straightRoute(tripId: string, start: GeoPoint, end: GeoPoint, now: number): TripRoute {
  return { tripId, kind: 'straight', points: [start, end], distanceKm: distanceKm(start, end), fetchedTs: now };
}
