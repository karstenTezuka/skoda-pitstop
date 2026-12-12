import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Alert } from 'react-native';

import { reminderDoneKey } from '@/domain/notify';
import { useCar } from '@/hub/car-store';
import { useSettings } from '@/hub/settings-store';

import { ACTION, snoozeReminder } from './notifications';

function go(url: unknown) {
  // Only our own in-app routes; never an arbitrary URL from a payload.
  if (typeof url === 'string' && url.startsWith('/')) router.push(url as Href);
}

/**
 * Handles a tapped notification or one of its buttons. Every button opens the
 * app (iOS only runs JavaScript for those), does its job, then shows where it
 * landed. Exported for tests.
 */
export function openFromNotification(response: Notifications.NotificationResponse | null): void {
  if (!response) return;
  const content = response.notification.request.content;
  const data = (content.data ?? {}) as Record<string, unknown>;
  const settings = useSettings.getState();

  switch (response.actionIdentifier) {
    case ACTION.thatWasMe:
      if (typeof data.alertId === 'string') {
        settings.update({ acknowledgedAlerts: { ...settings.acknowledgedAlerts, [data.alertId]: Date.now() } });
      }
      go('/trips/alerts');
      break;
    case ACTION.remindTomorrow:
      snoozeReminder(content).catch(() => {});
      go('/garage');
      Alert.alert('Reminder snoozed', 'We’ll remind you again tomorrow at 9 AM.');
      break;
    case ACTION.markDone: {
      const id = data.reminderId;
      if (id === 'service') {
        // Same as Garage › Mark service done: restarts the schedule from today.
        settings.update({ lastServiceTs: Date.now(), lastServiceKm: useCar.getState().snapshot?.telemetry.odometerKm ?? null });
      } else if (typeof id === 'string' && typeof data.dueTs === 'number') {
        settings.update({ doneReminders: { ...settings.doneReminders, [reminderDoneKey(id, data.dueTs)]: true } });
      }
      go('/garage');
      break;
    }
    default:
      // A plain tap, "Show on map" and "View trip" all open the screen the notification points at.
      go(data.url);
  }
  Notifications.clearLastNotificationResponse();
}

/** Handles notification taps and buttons, on a cold start and while the app runs. */
export function useNotificationTaps(): void {
  useEffect(() => {
    // Wait for saved settings, or a button's change would be overwritten when they load.
    const handle = (r: Notifications.NotificationResponse | null) => {
      if (useSettings.persist.hasHydrated()) openFromNotification(r);
      else {
        const unsub = useSettings.persist.onFinishHydration(() => {
          unsub();
          openFromNotification(r);
        });
      }
    };
    handle(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, []);
}
