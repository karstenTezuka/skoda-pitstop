import { useEffect } from 'react';

import { useCar } from '@/hub/car-store';
import { useNow, useReminders } from '@/hub/hooks';
import { useLog } from '@/hub/log-store';
import { useSettings } from '@/hub/settings-store';

import { publishSnapshot } from './publish';

/**
 * Writes the widget snapshot whenever the car data, fuel log, reminders or
 * privacy setting change, so Home/Lock Screen widgets stay current. Does nothing
 * while widgets are switched off (config/features).
 */
export function usePublishWidgets(enabled: boolean): void {
  const snapshot = useCar((s) => s.snapshot);
  const lastSyncTs = useCar((s) => s.lastSyncTs);
  const fills = useLog((s) => s.fills);
  const tankL = useSettings((s) => s.tankL);
  const privacy = useSettings((s) => s.privacyMode);
  const now = useNow(60 * 60 * 1000);
  const reminders = useReminders(now);

  useEffect(() => {
    if (!enabled) return;
    publishSnapshot({
      car: snapshot,
      fills,
      reminders: reminders.map((r) => r.reminder),
      tankL,
      now: Date.now(),
      privacy,
    });
    // reminders is derived; depend on its length + snapshot identity instead of the array.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, snapshot, lastSyncTs, fills, tankL, privacy]);
}
