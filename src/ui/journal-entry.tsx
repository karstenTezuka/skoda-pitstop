import { router } from 'expo-router';

import { formatDuration, formatKm, formatTime } from '@/domain/format';
import { tripCostPaise } from '@/domain/fuel';
import type { JournalItem } from '@/domain/journal';
import { formatPaise } from '@/domain/money';
import { noteFor } from '@/domain/parking';
import { purposeOf, routeLabel } from '@/domain/trips';
import { useLog } from '@/hub/log-store';
import { useSettings } from '@/hub/settings-store';

import { EVENT_META } from './event-meta';
import { TimelineItem } from './journal';
import { openPlace } from './maps';

/** One journal item (trip, parking stay or alert) as a timeline row. */
export function JournalEntry({ item, last }: { item: JournalItem; last: boolean }) {
  const privacy = useSettings((s) => s.privacyMode);
  const purpose = useSettings((s) => s.tripFilter);
  const tankL = useSettings((s) => s.tankL);
  const pricePaise = useSettings((s) => s.fuelPricePaise);
  const purposes = useLog((s) => s.tripPurposes);
  const notes = useLog((s) => s.parkingNotes);

  if (item.kind === 'trip') {
    const t = item.trip;
    const cost = tripCostPaise(t, tankL, pricePaise);
    return (
      <TimelineItem
        icon="car.fill"
        tone="blue"
        title={routeLabel(t, privacy)}
        meta={[formatTime(t.startTs), formatDuration(t.drivingS + t.idleS), t.driverScore != null ? `score ${t.driverScore}` : null, cost != null ? formatPaise(cost) : null]
          .filter(Boolean)
          .join(' · ')}
        value={`${formatKm(t.distanceKm, 1)} km`}
        tag={purpose === 'all' && purposeOf(t, purposes) === 'business' ? 'Business' : undefined}
        last={last}
        onPress={() => router.push(`/trips/${t.id}`)}
      />
    );
  }

  if (item.kind === 'parking') {
    const s = item.spot;
    const label = privacy ? 'Parked spot' : (s.location.label ?? `${s.location.lat.toFixed(4)}, ${s.location.lon.toFixed(4)}`);
    const stay = s.until != null ? `for ${formatDuration(Math.max(0, (s.until - s.since) / 1000))}` : 'now';
    return (
      <TimelineItem
        icon="parkingsign.circle.fill"
        tone="gray"
        title={`Parked · ${label}`}
        meta={[formatTime(s.since), stay, noteFor(s, notes)].filter(Boolean).join(' · ')}
        last={last}
        onPress={privacy ? undefined : () => openPlace(s.location)}
      />
    );
  }

  const a = item.alert;
  const meta = EVENT_META[a.type];
  const opens = Boolean(a.tripId || (a.location && !privacy));
  return (
    <TimelineItem
      icon={meta.icon}
      tone={meta.color}
      title={a.title}
      meta={[formatTime(a.ts), a.detail].filter(Boolean).join(' · ')}
      last={last}
      onPress={
        opens
          ? () => {
              if (a.tripId) router.push(`/trips/${a.tripId}`);
              else if (a.location) openPlace(a.location);
            }
          : undefined
      }
    />
  );
}
