/**
 * Where the car has been parked, newest first. Built from trip ends (kept
 * forever, often with place names) plus the latest engine-off event when its
 * trip hasn't synced yet.
 */
import type { CarEvent, Place, Trip } from '@/model/types';

import { placeKey } from './places';

export interface ParkedSpot {
  /** Id for lists; changes when an engine-off spot is replaced by its synced trip. */
  id: string;
  location: Place;
  since: number;
  /** When the car next moved; null while it's still parked here. */
  until: number | null;
}

function known(p: Place): boolean {
  return p.lat !== 0 || p.lon !== 0;
}

export function parkingHistory(trips: Trip[], events: CarEvent[], limit = 100): ParkedSpot[] {
  const sorted = [...trips].sort((a, b) => a.startTs - b.startTs);
  const spots: ParkedSpot[] = [];
  sorted.forEach((t, i) => {
    if (!known(t.end)) return;
    spots.push({ id: `park@${t.id}`, location: t.end, since: t.endTs, until: sorted[i + 1]?.startTs ?? null });
  });

  // An engine-off newer than the last trip end means a trip still to sync.
  const lastEnd = sorted[sorted.length - 1]?.endTs ?? 0;
  const off = events
    .filter((e) => e.type === 'engine_off' && e.location && e.ts > lastEnd + 60_000)
    .sort((a, b) => b.ts - a.ts)[0];
  if (off?.location) {
    const prev = spots[spots.length - 1];
    if (prev && prev.until == null) prev.until = off.ts;
    spots.push({ id: `park@${off.id}`, location: { ...off.location }, since: off.ts, until: null });
  }

  // Driving now (or a trip not yet synced): the newest spot ended at the next engine-on.
  const last = spots[spots.length - 1];
  if (last && last.until == null) {
    const nextOn = events.filter((e) => e.type === 'engine_on' && e.ts > last.since).sort((a, b) => a.ts - b.ts)[0];
    if (nextOn) last.until = nextOn.ts;
  }
  return spots.reverse().slice(0, limit);
}

/** An engine-off and the end of the trip it closed can be this far apart. */
const SAME_STAY_MS = 10 * 60 * 1000;

/**
 * Notes are keyed by place and arrival time, not the spot id: a note written
 * before the trip synced (engine-off spot) must survive when the trip replaces it.
 */
export function noteKeyFor(spot: ParkedSpot): string {
  return `${placeKey(spot.location)}@${spot.since}`;
}

/** The key of an existing note for this stay (same place, arrival within minutes), if any. */
export function findNoteKey(spot: ParkedSpot, notes: Record<string, string>): string | null {
  const place = placeKey(spot.location);
  for (const key of Object.keys(notes)) {
    const at = key.lastIndexOf('@');
    if (key.slice(0, at) === place && Math.abs(Number(key.slice(at + 1)) - spot.since) <= SAME_STAY_MS) return key;
  }
  return null;
}

export function noteFor(spot: ParkedSpot, notes: Record<string, string>): string | undefined {
  const key = findNoteKey(spot, notes);
  return key ? notes[key] : undefined;
}
