/**
 * Background refresh: iOS/Android wake the app occasionally (~every 15 min at
 * best, at the OS's discretion) to pull fresh car data, update stored history,
 * and re-check reminders. Registered once; the task is defined at module scope.
 *
 * Imported by app/_layout.tsx so TaskManager sees the definition at startup.
 */
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

import { describeCloudError } from '@/cloud/errors';
import { vwClient } from '@/cloud/provider';
import { parkingFromEvents } from '@/cloud/mappers';
import { loadStoredEvents, saveEvents, saveProfile, saveTrips } from '@/db/database';
import { alertFeed, computedAlerts } from '@/domain/alerts';
import { geofenceAlerts, timeFenceAlerts } from '@/domain/fences';
import { buildReminders } from '@/domain/reminders';
import { useFences } from '@/hub/fence-store';
import { useLog } from '@/hub/log-store';
import { useSettings } from '@/hub/settings-store';
import type { GeoPoint } from '@/model/types';

import { notifyNewAlerts } from './alerts';
import { syncReminderNotifications } from './notifications';

export const BACKGROUND_SYNC_TASK = 'pitstop-background-sync';
const WINDOW_DAYS = 7;

export interface BackgroundSyncResult {
  engineOn: boolean;
  /** Where the car was last parked (newest located engine-off), for the drive-detection geofence. */
  parking: GeoPoint | null;
}

/**
 * One background refresh: pull the latest car data, store it, notify new alerts
 * and re-plan reminders. Run by the scheduled background task.
 * Returns null when not linked (nothing to do).
 */
export async function runBackgroundSync(): Promise<BackgroundSyncResult | null> {
  const client = vwClient();
  await client.getSession();
  if (!client.isLinked || !client.configured) return null;

  const now = Date.now();
  const profile = await client.loadProfile();
  // A short window in the background; the foreground app does the deep history pull.
  const [telemetry, trips, events] = await Promise.all([
    client.getTelemetry(),
    client.getTrips(now - WINDOW_DAYS * 24 * 60 * 60 * 1000, now),
    client.getEvents(),
  ]);
  const allTrips = await saveTrips(trips);
  await saveEvents(events);
  await saveProfile(profile);

  // Stores live in persisted storage that may not be loaded yet in a background launch.
  await Promise.all([useSettings.persist.rehydrate(), useFences.persist.rehydrate(), useLog.persist.rehydrate()]);
  const stored = await loadStoredEvents();
  const st = useSettings.getState();
  if (!st.demoMode) {
    const { geofences, timeFences } = useFences.getState();
    await notifyNewAlerts(
      alertFeed(stored, [
        ...computedAlerts({ trips: allTrips, telemetry, speedLimitKmh: st.speedLimitKmh }),
        ...geofenceAlerts(geofences, allTrips),
        ...timeFenceAlerts(timeFences, allTrips),
      ]),
      Date.now(),
      allTrips
    );
  }

  const reminders = buildReminders({
    profile,
    odometerKm: telemetry.odometerKm,
    manual: useLog.getState().reminders,
    serviceIntervalKm: st.serviceIntervalKm,
    serviceIntervalMonths: st.serviceIntervalMonths,
    lastServiceKm: st.lastServiceKm,
    lastServiceTs: st.lastServiceTs,
  });
  if (!st.demoMode && st.notificationsEnabled) await syncReminderNotifications(reminders, now);

  return { engineOn: telemetry.engineOn, parking: parkingFromEvents(stored)?.location ?? null };
}

TaskManager.defineTask(BACKGROUND_SYNC_TASK, async () => {
  try {
    await runBackgroundSync();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (e) {
    // Rate limits and auth lapses are expected occasionally; don't crash the task.
    void describeCloudError(e);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** Registers the background task if the OS allows it. Safe to call repeatedly. */
export async function registerBackgroundSync(): Promise<void> {
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status === BackgroundTask.BackgroundTaskStatus.Restricted) return;
    const already = await TaskManager.isTaskRegisteredAsync(BACKGROUND_SYNC_TASK);
    if (!already) await BackgroundTask.registerTaskAsync(BACKGROUND_SYNC_TASK, { minimumInterval: 15 });
  } catch {
    // Not available in Expo Go or on a simulator; ignored.
  }
}

export async function unregisterBackgroundSync(): Promise<void> {
  try {
    if (await TaskManager.isTaskRegisteredAsync(BACKGROUND_SYNC_TASK)) {
      await BackgroundTask.unregisterTaskAsync(BACKGROUND_SYNC_TASK);
    }
  } catch {
    // ignore
  }
}
