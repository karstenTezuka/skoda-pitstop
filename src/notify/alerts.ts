import { advanceMarker, alertNotification, alertsToNotify, notificationBatch, unreadCount, type Alert, type PlannedAlertNotification } from '@/domain/alerts';
import { useCar } from '@/hub/car-store';
import { useSettings } from '@/hub/settings-store';
import type { Trip } from '@/model/types';

import { notifyNow } from './notifications';

/**
 * Sends local notifications for alerts not handled before, then records them.
 * The first call only sets a baseline, so existing history never floods in.
 * With notifications off alerts are still recorded, so turning them on later
 * doesn't replay old ones.
 */
export async function notifyNewAlerts(alerts: Alert[], now = Date.now(), extraTrips: Trip[] = []): Promise<void> {
  const { alertMarker, alertPrefs, notificationsEnabled, alertsSeenTs, update } = useSettings.getState();
  const fresh = alertsToNotify(alerts, alertMarker, alertPrefs);
  update({ alertMarker: advanceMarker(alerts, alertMarker, now) });
  if (!notificationsEnabled) return;
  const { privacyMode, acknowledgedAlerts } = useSettings.getState();
  const trips = useCar.getState().snapshot?.trips ?? extraTrips;
  const byId = new Map(trips.map((t) => [t.id, t]));
  const badge = unreadCount(alerts, alertsSeenTs, now, acknowledgedAlerts);
  for (const n of notificationBatch(fresh, { trip: (id) => byId.get(id), privacy: privacyMode })) {
    await notifyNow(n.title, n.body, { subtitle: n.subtitle, url: n.url, urgent: n.urgent, badge, category: n.category, alertId: n.alertId });
  }
}

/**
 * A sample "car left Home" alert on the latest trip, built by the same code as real
 * alerts, so a test shows the real title, route subtitle and buttons.
 */
export function testAlertNotification(now = Date.now()): PlannedAlertNotification {
  const trips = useCar.getState().snapshot?.trips ?? [];
  const trip = trips.reduce<Trip | undefined>((a, t) => (!a || t.startTs > a.startTs ? t : a), undefined);
  const alert: Alert = {
    id: `test@${now}`,
    ts: trip?.startTs ?? now,
    type: 'geofence',
    title: 'Test: your car left Home',
    detail: 'This is how car alerts look. Tap to open the trip, or try the buttons.',
    origin: 'pitstop',
    tripId: trip?.id,
  };
  return alertNotification(alert, { trip: (id) => (id === trip?.id ? trip : undefined), privacy: useSettings.getState().privacyMode });
}
