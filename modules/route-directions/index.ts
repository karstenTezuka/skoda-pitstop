import { requireOptionalNativeModule } from 'expo-modules-core';

/** One driving route from Apple Maps. */
export interface DirectionsRoute {
  distanceM: number;
  durationS: number;
  /** [lat, lon] pairs along the road. */
  points: [number, number][];
}

/** Address parts from Apple's reverse geocoder; any may be missing. */
export interface PlaceParts {
  subLocality?: string;
  locality?: string;
  name?: string;
}

interface RouteDirectionsNativeModule {
  driving(fromLat: number, fromLon: number, toLat: number, toLon: number): Promise<DirectionsRoute[]>;
  placeName(lat: number, lon: number): Promise<PlaceParts | null>;
}

const native = requireOptionalNativeModule<RouteDirectionsNativeModule>('RouteDirectionsModule');

/** False in Expo Go and builds made before this module existed. */
export function isAvailable(): boolean {
  return native != null;
}

/** Driving routes (with alternatives) between two points; null when unavailable or Apple Maps fails. */
export async function drivingRoutes(from: { lat: number; lon: number }, to: { lat: number; lon: number }): Promise<DirectionsRoute[] | null> {
  if (!native) return null;
  try {
    return await native.driving(from.lat, from.lon, to.lat, to.lon);
  } catch {
    return null;
  }
}

export type PlaceLookup = { status: 'found'; parts: PlaceParts } | { status: 'none' } | { status: 'error' };

/**
 * Address parts for a point from Apple Maps. 'none' means Apple has no name for
 * it (safe to remember); 'error' means try again later (offline, throttled, or
 * the module isn't in this build).
 */
export async function placeName(point: { lat: number; lon: number }): Promise<PlaceLookup> {
  if (!native) return { status: 'error' };
  try {
    const parts = await native.placeName(point.lat, point.lon);
    return parts ? { status: 'found', parts } : { status: 'none' };
  } catch {
    return { status: 'error' };
  }
}
