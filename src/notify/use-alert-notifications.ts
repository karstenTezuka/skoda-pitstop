import { useEffect, useState } from 'react';

import { useCar } from '@/hub/car-store';
import { useFences } from '@/hub/fence-store';
import { useSettings } from '@/hub/settings-store';
import { useAlerts } from '@/hub/use-alerts';

import { notifyNewAlerts } from './alerts';

/** Notifies about new alerts after each sync. Off in demo mode (sample data isn't news). */
export function useAlertNotifications(): void {
  const alerts = useAlerts();
  const demoMode = useSettings((s) => s.demoMode);
  const lastSyncTs = useCar((s) => s.lastSyncTs);
  // Fences load from storage asynchronously; without them their alerts would look new later.
  const [fencesReady, setFencesReady] = useState(() => useFences.persist.hasHydrated());
  useEffect(() => (fencesReady ? undefined : useFences.persist.onFinishHydration(() => setFencesReady(true))), [fencesReady]);

  useEffect(() => {
    // Only after a real sync: hydrated history alone isn't new.
    if (demoMode || lastSyncTs == null || !fencesReady) return;
    notifyNewAlerts(alerts).catch(() => {});
  }, [alerts, demoMode, lastSyncTs, fencesReady]);
}
