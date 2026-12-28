import type { SeriesPoint } from '@/model/types';

import { parkingFromEvents } from '@/cloud/mappers';
import { vwClient } from '@/cloud/provider';
import { latestStoredTripEnd } from '@/db/database';

import type { CarSnapshot, CarSource } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Days of trip history to pull on a full sync; older trips stay in local storage. */
const HISTORY_DAYS = 90;
/** Re-read this much before the newest stored trip, so late-arriving or corrected trips are picked up. */
const OVERLAP_DAYS = 3;
/** A full history pull at most this often; syncs in between only fetch recent trips. */
const FULL_PULL_MS = DAY_MS;

let lastFullPull = 0;

/**
 * Start of the trip window for this sync: the whole history window on the first
 * sync of a launch (and daily after), otherwise a few days before the newest
 * stored trip. Keeps the 2-minute poll to one trips request instead of several.
 */
export function tripWindowStart(now: number, latestEnd: number | null, lastFull: number): number {
  const full = now - HISTORY_DAYS * DAY_MS;
  if (latestEnd == null || now - lastFull >= FULL_PULL_MS) return full;
  return Math.max(full, latestEnd - OVERLAP_DAYS * DAY_MS);
}

/** Reads the owner's car from the VW cloud and shapes it like every other source. */
export const cloudSource: CarSource = {
  id: 'cloud',
  async fetchSnapshot(now) {
    const client = vwClient();
    const profile = await client.loadProfile();
    const from = tripWindowStart(now, await latestStoredTripEnd().catch(() => null), lastFullPull);
    // Telemetry (with its live position) and trips are independent; fetch together.
    const [live, trips, events] = await Promise.all([client.getLiveStatus(), client.getTrips(from, now), client.getEvents(from, now)]);
    const telemetry = live.telemetry ?? (await client.getTelemetry());
    if (from === now - HISTORY_DAYS * DAY_MS) lastFullPull = now;

    // Battery history isn't a cloud endpoint; seed from the latest reading.
    const batteryHistory: SeriesPoint[] =
      telemetry.batteryV != null ? [{ ts: telemetry.ts, value: telemetry.batteryV }] : [];

    // Parking: the newest engine-off event, OR the current telemetry position when the car is off and that
    // position is newer (the eSIM events feed lags behind live telemetry, so the event spot can be stale).
    const eventParking = parkingFromEvents(events);
    const livePos = telemetry.engineOn === false ? live.position : null;
    const parking =
      livePos && (!eventParking || livePos.ts > eventParking.since)
        ? { location: { lat: livePos.lat, lon: livePos.lon }, since: livePos.ts, source: 'cloud' as const }
        : eventParking;

    return {
      profile: {
        ...profile,
        connectedSince: profile.connectedSince ?? client.connectedSince,
        connectivityEnd: profile.connectivityEnd ?? client.connectivityEnd,
      },
      telemetry,
      trips,
      events,
      parking,
      batteryHistory,
    } satisfies CarSnapshot;
  },
};
