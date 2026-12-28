import { create } from 'zustand';

import { CloudError, describeCloudError } from '@/cloud/errors';
import { clearAll, loadProfile, loadStoredEvents, loadStoredTrips, loadTelemetry, saveEvents, saveProfile, saveTelemetry, saveTrips } from '@/db/database';
import { parkingFromEvents } from '@/cloud/mappers';
import { applyLabels, withLabel } from '@/domain/places';
import { fillMissingStarts } from '@/domain/trips';
import { cloudSource } from '@/sources/cloud';
import { mockSourceFor } from '@/sources/mock';
import { FEATURES } from '@/config/features';
import type { Telemetry } from '@/model/types';
import type { CarSnapshot, CarSource } from '@/sources/types';

import { useLog } from './log-store';
import { usePlaces } from './place-store';
import { useSettings } from './settings-store';

type SyncStatus = 'idle' | 'syncing' | 'error';

export interface CurrentDrive {
  startedTs: number;
  /** Null when the drive began before we saw it, so distance can't be told. */
  startOdometerKm: number | null;
}

/**
 * Latest car state. Live telemetry comes from the active source each sync;
 * trips, events and the profile are merged into SQLite so history survives
 * restarts and grows past the cloud's 30-day window.
 */
interface CarStore {
  snapshot: CarSnapshot | null;
  status: SyncStatus;
  error: string | null;
  /** The last sync failed because the VW session is gone; the owner must sign in again. */
  needsSignIn: boolean;
  lastSyncTs: number | null;
  sourceId: CarSource['id'];
  /** True once the VW account is linked, so the cloud source is usable. */
  linked: boolean;
  /** The saved VW session has been read, so `linked` is known. */
  sessionChecked: boolean;
  /** Stored history has been read (whether or not there was any). */
  hydrated: boolean;
  /**
   * High-rate live telemetry layered over the snapshot's (demo drive for now).
   * Kept separate so per-second updates only re-render the live gauges.
   */
  live: Telemetry | null;
  /** The drive in progress (engine on), tracked across syncs; null when parked. */
  drive: CurrentDrive | null;
  setLinked(linked: boolean): void;
  /** Loads stored history so screens aren't empty before the first sync. */
  hydrate(): Promise<void>;
  refresh(): Promise<void>;
  /** Wipes stored car history (used by "delete all data"). */
  wipe(): Promise<void>;
  /** Fills trip and parking place names from the place cache. */
  applyPlaces(): void;
}

/**
 * Demo mode always wins (so the app is explorable). Otherwise the cloud source
 * is used once the account is linked; null means "nothing to show yet".
 */
function activeSource(linked: boolean): CarSource | null {
  if (FEATURES.demo && useSettings.getState().demoMode) return mockSourceFor(useSettings.getState().demoCar);
  return linked ? cloudSource : null;
}

/** Live telemetry/profile from the sync, trips/events from storage (the merged truth). */
function composeSnapshot(fresh: CarSnapshot, trips: CarSnapshot['trips'], events: CarSnapshot['events']): CarSnapshot {
  const labels = usePlaces.getState().labels;
  // The source already chose the freshest parking (live position vs newest engine-off event); keep it,
  // and only fall back to events here if it somehow has none.
  const parking = fresh.parking ?? parkingFromEvents(events);
  return {
    ...fresh,
    trips: applyLabels(fillMissingStarts(trips), labels).trips,
    events,
    parking: parking ? { ...parking, location: withLabel(parking.location, labels) } : null,
  };
}

let refreshAgain = false;

export const useCar = create<CarStore>()((set, get) => ({
  snapshot: null,
  status: 'idle',
  error: null,
  needsSignIn: false,
  lastSyncTs: null,
  sourceId: 'mock',
  linked: false,
  sessionChecked: false,
  hydrated: false,
  live: null,
  drive: null,
  setLinked: (linked) => {
    // A fresh sign-in replaces an expired session; signing out leaves nothing to show.
    set(linked ? { linked, needsSignIn: false } : { linked, needsSignIn: false, snapshot: null, lastSyncTs: null, status: 'idle', error: null });
    // Fire-and-forget; dynamic import avoids a cycle with the background module.
    import('@/notify/background')
      .then((m) => (linked ? m.registerBackgroundSync() : m.unregisterBackgroundSync()))
      .catch(() => {});
    get().refresh();
  },
  hydrate: async () => {
    // Skip in demo mode: the mock source provides its own trips.
    if (useSettings.getState().demoMode || get().snapshot) {
      set({ hydrated: true });
      return;
    }
    try {
      const [trips, events, profile, telemetry] = await Promise.all([loadStoredTrips(), loadStoredEvents(), loadProfile(), loadTelemetry()]);
      if (trips.length === 0 && !profile) return;
      set((s) =>
        s.snapshot
          ? s
          : {
              snapshot: {
                profile: profile ?? EMPTY_PROFILE,
                telemetry: telemetry ?? OFFLINE_TELEMETRY,
                trips: applyLabels(fillMissingStarts(trips), usePlaces.getState().labels).trips,
                events,
                parking: parkingFromEvents(events),
                batteryHistory: [],
              },
            }
      );
    } catch {
      // A storage read failure shouldn't block the app; the sync still runs.
    }
    set({ hydrated: true });
  },
  refresh: async () => {
    // A refresh asked for mid-sync (e.g. the demo car changed) runs again once this one ends.
    if (get().status === 'syncing') {
      refreshAgain = true;
      return;
    }
    refreshAgain = false;
    // Until the saved session is read, "not linked" isn't known yet; don't clear anything.
    if (!get().sessionChecked) return;
    const source = activeSource(get().linked);
    if (!source) {
      set({ snapshot: null, status: 'idle', error: null, needsSignIn: false, lastSyncTs: null, sourceId: 'cloud' });
      return;
    }
    set({ status: 'syncing', error: null, sourceId: source.id });
    try {
      const now = Date.now();
      const fresh = await source.fetchSnapshot(now);
      // Mock data stays in memory; real cloud data is persisted and merged with history.
      if (source.id === 'cloud') {
        // Sequential: expo-sqlite uses one connection, so writes must not overlap.
        const trips = await saveTrips(fresh.trips);
        await saveEvents(fresh.events);
        const events = await loadStoredEvents();
        await saveProfile(fresh.profile);
        await saveTelemetry(fresh.telemetry);
        set({ snapshot: composeSnapshot(fresh, trips, events), status: 'idle', needsSignIn: false, lastSyncTs: now });
      } else {
        set({ snapshot: fresh, status: 'idle', lastSyncTs: now });
      }
    } catch (e) {
      const signedOut = e instanceof CloudError && (e.kind === 'auth' || e.kind === 'signed_out' || e.kind === 'telematics_login');
      set({ status: 'error', error: describeCloudError(e), needsSignIn: signedOut });
    }
    if (refreshAgain) get().refresh();
  },
  wipe: async () => {
    await clearAll();
    // Place names are a location history too; tags and notes belong to the deleted trips.
    usePlaces.getState().clear();
    useLog.getState().clearTripData();
    set({ snapshot: null, lastSyncTs: null });
    get().refresh();
  },
  applyPlaces: () => {
    const snap = get().snapshot;
    if (!snap) return;
    const labels = usePlaces.getState().labels;
    const { trips, changed } = applyLabels(snap.trips, labels);
    const named = snap.parking ? withLabel(snap.parking.location, labels) : null;
    const parking = snap.parking && named && named !== snap.parking.location ? { ...snap.parking, location: named } : snap.parking;
    if (changed.length === 0 && parking === snap.parking) return;
    // Names stay derived from the place cache (not written into stored trips), so the format can change.
    set({ snapshot: { ...snap, trips, parking } });
  },
}));

/**
 * Whether the app's car data may be shown: a linked account whose session still
 * works (or demo data in development builds). Signed out means sign-in screen only.
 */
export function useSignedIn(): boolean {
  const account = useCar((s) => s.linked && !s.needsSignIn);
  const demo = useSettings((s) => FEATURES.demo && s.demoMode);
  return account || demo;
}

const EMPTY_PROFILE: CarSnapshot['profile'] = {
  model: 'Skoda',
  variant: '',
  engine: '',
  gearbox: '',
  colour: '',
  regNo: '',
  vin: '',
  connectedSince: null,
  insuranceExpiry: null,
  pucExpiry: null,
  warrantyEnd: null,
  servicePlanEnd: null,
};

/** Placeholder telemetry for stored-only state before the first sync; all unknown (ts 0 = no reading). */
const OFFLINE_TELEMETRY: CarSnapshot['telemetry'] = {
  ts: 0,
  source: 'cloud',
  engineOn: false,
  fuelPct: null,
  odometerKm: null,
  speedKmh: null,
  rpm: null,
  coolantC: null,
  intakeAirC: null,
  engineLoadPct: null,
  batteryV: null,
  milOn: null,
  distanceWithMilKm: null,
  distanceSinceDtcClearKm: null,
  signalBars: null,
};

/** A drive we only learn about this long after engine-on still counts as "seen from the start". */
const FRESH_START_MS = 2 * 60 * 1000;

/**
 * Start of the current drive: the cloud's latest engine-on event when it's newer
 * than the last engine-off, otherwise the first reading we saw with the engine on.
 */
function driveFrom(events: CarSnapshot['events'], t: Telemetry, now: number): CurrentDrive {
  let lastOn = 0;
  let lastOff = 0;
  for (const e of events) {
    if (e.type === 'engine_on') lastOn = Math.max(lastOn, e.ts);
    else if (e.type === 'engine_off') lastOff = Math.max(lastOff, e.ts);
  }
  const startedTs = lastOn > lastOff ? lastOn : t.ts || now;
  return { startedTs, startOdometerKm: now - startedTs <= FRESH_START_MS ? t.odometerKm : null };
}

// Keep `drive` in step with the engine state, whichever feed reports it.
useCar.subscribe((s) => {
  const t = s.live ?? s.snapshot?.telemetry;
  const on = t?.engineOn === true;
  if (on && t && !s.drive) useCar.setState({ drive: driveFrom(s.snapshot?.events ?? [], t, Date.now()) });
  else if (!on && s.drive) useCar.setState({ drive: null });
});
