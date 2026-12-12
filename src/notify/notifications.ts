import { AndroidImportance } from 'expo-notifications';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { NOTIFICATION_CATEGORY, type PlannedAlertNotification } from '@/domain/alerts';
import { planNotifications, type PlannedNotification } from '@/domain/notify';
import { useSettings } from '@/hub/settings-store';
import type { Reminder } from '@/model/types';

/** Tag stored on our scheduled notifications so we only manage our own. */
const OWNER = 'pitstop-reminder';

/** Foreground behaviour: show a banner even while the app is open. */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: true,
  }),
});

export async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

export async function permissionStatus(): Promise<'granted' | 'denied' | 'undetermined'> {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}

/** Action button ids, handled in use-notification-taps. */
export const ACTION = {
  showMap: 'showMap',
  thatWasMe: 'thatWasMe',
  viewTrip: 'viewTrip',
  remindTomorrow: 'remindTomorrow',
  markDone: 'markDone',
} as const;

// Every button opens the app: on iOS, JavaScript only runs for actions that do.
const opens = { opensAppToForeground: true, isDestructive: false, isAuthenticationRequired: false };

let categoriesReady: Promise<void> | null = null;

/** Registers the button sets once per launch (iOS long-press / pull-down actions). */
export function setupCategories(): Promise<void> {
  categoriesReady ??= (async () => {
    await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORY.fence, [
      { identifier: ACTION.showMap, buttonTitle: 'Show on map', options: opens },
      { identifier: ACTION.thatWasMe, buttonTitle: 'That was me', options: opens },
    ]);
    await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORY.trip, [
      { identifier: ACTION.viewTrip, buttonTitle: 'View trip', options: opens },
    ]);
    await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORY.reminder, [
      { identifier: ACTION.remindTomorrow, buttonTitle: 'Remind me tomorrow', options: opens },
      { identifier: ACTION.markDone, buttonTitle: 'Mark as done', options: opens },
    ]);
  })().catch(() => {
    categoriesReady = null;
  });
  return categoriesReady;
}

/** Android notification channels (users can mute each in system settings). Ignored on iOS. */
const CHANNEL = { reminders: 'reminders', alerts: 'car-alerts', urgent: 'car-alerts-urgent' } as const;

async function setupChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Promise.all([
    Notifications.setNotificationChannelAsync(CHANNEL.reminders, { name: 'Reminders', importance: AndroidImportance.DEFAULT }),
    Notifications.setNotificationChannelAsync(CHANNEL.alerts, { name: 'Car alerts', importance: AndroidImportance.DEFAULT }),
    Notifications.setNotificationChannelAsync(CHANNEL.urgent, {
      name: 'Urgent car alerts',
      description: 'Towing, impact or the telematics device being removed',
      importance: AndroidImportance.HIGH,
      sound: 'default',
    }),
  ]);
}

/** Our currently scheduled reminder notifications, keyed by their plan id. */
async function scheduledByPlanId(): Promise<Map<string, string>> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  const map = new Map<string, string>();
  for (const n of all) {
    const data = n.content.data as { owner?: string; planId?: string } | undefined;
    if (data?.owner === OWNER && typeof data.planId === 'string') map.set(data.planId, n.identifier);
  }
  return map;
}

async function scheduleOne(n: PlannedNotification): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: n.title,
      subtitle: n.subtitle,
      body: n.body,
      data: { owner: OWNER, planId: n.id, reminderId: n.reminderId, dueTs: n.dueTs, url: '/garage' },
      threadIdentifier: THREADS.reminders,
      categoryIdentifier: NOTIFICATION_CATEGORY.reminder,
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(n.fireAt), channelId: CHANNEL.reminders },
  });
}

/**
 * Reconciles iOS/Android scheduled notifications with the plan for `reminders`:
 * schedules anything new, cancels anything stale. Idempotent; call after every
 * reminder change and on app open. Returns how many are now scheduled.
 */
export async function syncReminderNotifications(reminders: Reminder[], now = Date.now()): Promise<number> {
  if (!(await ensurePermission())) return 0;
  await Promise.all([setupChannel(), setupCategories()]);

  const plan = planNotifications(reminders, now, useSettings.getState().doneReminders);
  const wanted = new Map(plan.map((p) => [p.id, p]));
  const existing = await scheduledByPlanId();

  for (const [planId, identifier] of existing) {
    if (!wanted.has(planId)) await Notifications.cancelScheduledNotificationAsync(identifier);
  }
  for (const [planId, planned] of wanted) {
    if (!existing.has(planId)) await scheduleOne(planned);
  }
  return wanted.size;
}

/** Notification groups in Notification Centre (iOS thread / Android group). */
export const THREADS = { alerts: 'pitstop-alerts', reminders: 'pitstop-reminders' } as const;

export interface NowOptions {
  /** Bold line under the title (route and time). */
  subtitle?: string;
  /** In-app route opened on tap. */
  url?: string;
  /** Button set (NOTIFICATION_CATEGORY). */
  category?: string;
  /** The alert, for "That was me". */
  alertId?: string;
  /**
   * Urgent: plays a sound and asks for time-sensitive delivery. Breaking through Focus needs the
   * time-sensitive entitlement, which free Personal Team builds can't have; until then iOS treats it as active.
   */
  urgent?: boolean;
  /** App icon badge to show with this notification. */
  badge?: number;
}

/** A one-off car alert fired now, outside the reminder set. */
export async function notifyNow(title: string, body: string, options: NowOptions = {}): Promise<void> {
  if (!(await ensurePermission())) return;
  await Promise.all([setupChannel(), setupCategories()]);
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      subtitle: options.subtitle,
      body,
      data: { url: options.url, alertId: options.alertId },
      threadIdentifier: THREADS.alerts,
      categoryIdentifier: options.category,
      interruptionLevel: options.urgent ? 'timeSensitive' : 'active',
      sound: options.urgent ? 'default' : undefined,
      badge: options.badge,
    },
    // Android needs the channel here; iOS shows it at once either way.
    trigger: Platform.OS === 'android' ? { channelId: options.urgent ? CHANNEL.urgent : CHANNEL.alerts } : null,
  });
}

/**
 * A sample alert a few seconds from now, so the owner can close or lock the app and
 * check that notifications arrive, with the same look and buttons as a real one.
 * Returns false when permission is missing.
 */
export async function sendTestNotification(n: PlannedAlertNotification, delayS = 10): Promise<boolean> {
  if (!(await ensurePermission())) return false;
  await Promise.all([setupChannel(), setupCategories()]);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: n.title,
      subtitle: n.subtitle,
      body: n.body,
      data: { url: n.url, alertId: n.alertId },
      threadIdentifier: THREADS.alerts,
      categoryIdentifier: n.category,
      sound: 'default',
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: delayS, channelId: CHANNEL.alerts },
  });
  return true;
}

/** "Remind me tomorrow": the same reminder again at 9 AM tomorrow (one-off, not part of the plan). */
export async function snoozeReminder(content: Notifications.NotificationContent, now = Date.now()): Promise<void> {
  const at = new Date(now);
  at.setDate(at.getDate() + 1);
  at.setHours(9, 0, 0, 0);
  const data = (content.data ?? {}) as Record<string, unknown>;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: content.title ?? 'Reminder',
      subtitle: content.subtitle ?? undefined,
      body: content.body ?? '',
      // Not tagged as ours, so the next plan sync doesn't cancel it.
      data: { url: '/garage', reminderId: data.reminderId, dueTs: data.dueTs },
      threadIdentifier: THREADS.reminders,
      categoryIdentifier: NOTIFICATION_CATEGORY.reminder,
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL.reminders },
  });
}

/** Sets the app icon badge; quietly does nothing without badge permission. */
export async function setAppBadge(count: number): Promise<void> {
  await Notifications.setBadgeCountAsync(count).catch(() => false);
}

export async function cancelAllReminderNotifications(): Promise<void> {
  const existing = await scheduledByPlanId();
  for (const identifier of existing.values()) {
    await Notifications.cancelScheduledNotificationAsync(identifier);
  }
}
