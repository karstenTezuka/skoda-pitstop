import type { Trip } from '@/model/types';

/**
 * Merges freshly fetched trips into the stored set. Cloud trips are authoritative
 * for ids they contain; stored-only trips (older than the fetch window) are kept.
 * A stored trip is only overwritten when the incoming one still has location data,
 * so a later fetch that lost geocoded places doesn't erase them.
 */
export function mergeTrips(stored: Trip[], incoming: Trip[]): Trip[] {
  const byId = new Map(stored.map((t) => [t.id, t]));
  for (const t of incoming) {
    const prev = byId.get(t.id);
    byId.set(t.id, prev ? preferRicher(prev, t) : t);
  }
  return [...byId.values()].sort((a, b) => a.startTs - b.startTs);
}

function hasPlace(t: Trip): boolean {
  return t.start.lat !== 0 || t.start.lon !== 0 || t.end.lat !== 0 || t.end.lon !== 0;
}

function preferRicher(prev: Trip, next: Trip): Trip {
  // Keep the newer values, but don't lose coordinates/labels we already had.
  if (hasPlace(prev) && !hasPlace(next)) {
    return { ...next, start: prev.start, end: prev.end };
  }
  return {
    ...next,
    start: next.start.label ? next.start : prev.start.label ? prev.start : next.start,
    end: next.end.label ? next.end : prev.end.label ? prev.end : next.end,
  };
}

/** Newest-first; optionally limited. */
export function sortTripsDesc(trips: Trip[], limit?: number): Trip[] {
  const sorted = [...trips].sort((a, b) => b.startTs - a.startTs);
  return limit != null ? sorted.slice(0, limit) : sorted;
}
