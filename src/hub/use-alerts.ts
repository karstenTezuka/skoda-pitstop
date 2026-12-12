import { useMemo } from 'react';

import { alertFeed, computedAlerts, type Alert } from '@/domain/alerts';
import { geofenceAlerts, timeFenceAlerts } from '@/domain/fences';

import { useCar } from './car-store';
import { useFences } from './fence-store';
import { useSettings } from './settings-store';

/** Cloud events plus Pitstop's own alerts (including fences), newest first. */
export function useAlerts(): Alert[] {
  const trips = useCar((s) => s.snapshot?.trips);
  const events = useCar((s) => s.snapshot?.events);
  const telemetry = useCar((s) => s.snapshot?.telemetry ?? null);
  const speedLimitKmh = useSettings((s) => s.speedLimitKmh);
  const geofences = useFences((s) => s.geofences);
  const timeFences = useFences((s) => s.timeFences);
  return useMemo(() => {
    const t = trips ?? [];
    return alertFeed(events ?? [], [
      ...computedAlerts({ trips: t, telemetry, speedLimitKmh }),
      ...geofenceAlerts(geofences, t),
      ...timeFenceAlerts(timeFences, t),
    ]);
  }, [trips, events, telemetry, speedLimitKmh, geofences, timeFences]);
}
