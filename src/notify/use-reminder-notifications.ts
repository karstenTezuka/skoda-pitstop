import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useCar } from '@/hub/car-store';
import { useNow, useReminders } from '@/hub/hooks';
import { useSettings } from '@/hub/settings-store';

import { cancelAllReminderNotifications, syncReminderNotifications } from './notifications';

/**
 * Keeps scheduled local notifications in step with the current reminders.
 * Re-syncs when reminders change and when the app returns to the foreground
 * (so dates that have since passed get re-evaluated). No-op in demo mode and
 * while signed out, so the system permission prompt never comes before sign-in.
 */
export function useReminderNotifications(): void {
  const demoMode = useSettings((s) => s.demoMode);
  const linked = useCar((s) => s.linked);
  const enabled = useSettings((s) => s.notificationsEnabled);
  const done = useSettings((s) => s.doneReminders);
  // Re-evaluate daily; reminder timing doesn't need second-level precision.
  const statuses = useReminders(useNow(60 * 60 * 1000));
  // A stable signature of the reminders that matter for scheduling.
  const signature = statuses
    .map((s) => `${s.reminder.id}:${s.reminder.dueTs ?? ''}:${s.reminder.title}`)
    .join('|');

  useEffect(() => {
    if (demoMode || !linked) return;
    const reminders = statuses.map((s) => s.reminder);
    if (enabled) syncReminderNotifications(reminders).catch(() => {});
    else cancelAllReminderNotifications().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, demoMode, linked, enabled, done]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const s = useSettings.getState();
      if (state === 'active' && !s.demoMode && s.notificationsEnabled && useCar.getState().linked) {
        syncReminderNotifications(statuses.map((st) => st.reminder)).catch(() => {});
      }
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
}
