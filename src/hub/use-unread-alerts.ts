import { useEffect } from 'react';

import { unreadCount } from '@/domain/alerts';

import { useCar } from './car-store';
import { useNow } from './hooks';
import { useSettings } from './settings-store';
import { useAlerts } from './use-alerts';

/** Unread alerts for the bell. The first real sync marks existing history as read. */
export function useUnreadAlerts(): number {
  const alerts = useAlerts();
  const now = useNow(60_000);
  const seenTs = useSettings((s) => s.alertsSeenTs);
  const acknowledged = useSettings((s) => s.acknowledgedAlerts);
  const demoMode = useSettings((s) => s.demoMode);
  const lastSyncTs = useCar((s) => s.lastSyncTs);

  useEffect(() => {
    if (seenTs == null && lastSyncTs != null && !demoMode) useSettings.getState().update({ alertsSeenTs: lastSyncTs });
  }, [seenTs, lastSyncTs, demoMode]);

  return demoMode ? 0 : unreadCount(alerts, seenTs, now, acknowledged);
}
