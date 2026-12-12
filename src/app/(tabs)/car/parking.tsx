import { useMemo } from 'react';

import { formatDayHeading, formatSince, formatTime } from '@/domain/format';
import { noteFor, type ParkedSpot } from '@/domain/parking';
import { startOfDay } from '@/domain/trips';
import { useCar } from '@/hub/car-store';
import { useNow, useParkingHistory } from '@/hub/hooks';
import { useLog } from '@/hub/log-store';
import { useSettings } from '@/hub/settings-store';
import { Row, Section } from '@/ui/list';
import { openPlace } from '@/ui/maps';
import { editParkingNote } from '@/ui/parking-note';
import { EmptyState, Screen } from '@/ui/screen';

export default function ParkingHistoryScreen() {
  const now = useNow(60_000);
  const spots = useParkingHistory();
  const notes = useLog((s) => s.parkingNotes);
  const privacy = useSettings((s) => s.privacyMode);
  // The live feed can show the car driving off before the next sync closes the latest stay.
  const driving = useCar((s) => (s.live ?? s.snapshot?.telemetry)?.engineOn ?? false);

  const days = useMemo(() => {
    const map = new Map<number, ParkedSpot[]>();
    for (const s of spots) map.set(startOfDay(s.since), [...(map.get(startOfDay(s.since)) ?? []), s]);
    return [...map.entries()];
  }, [spots]);

  if (spots.length === 0) {
    return (
      <Screen>
        <EmptyState title="No parking history" message="Places you park appear here after each trip." />
      </Screen>
    );
  }

  return (
    <Screen>
      {days.map(([dayTs, list], i) => (
        <Section key={dayTs} header={formatDayHeading(dayTs, now)} footer={i === 0 ? 'Tap to open in Maps. Touch and hold to add a note.' : undefined}>
          {list.map((s) => {
            const label = privacy ? 'Parked spot' : (s.location.label ?? `${s.location.lat.toFixed(4)}, ${s.location.lon.toFixed(4)}`);
            const open = s.until == null && !driving;
            const stay =
              s.until != null ? `for ${formatSince(s.since, s.until)}` : driving ? 'until this drive' : `parked ${formatSince(s.since, now)} so far`;
            return (
              <Row
                key={s.id}
                icon={open ? 'parkingsign.circle.fill' : 'parkingsign'}
                iconBackground={open ? 'blue' : 'gray'}
                title={label}
                subtitle={[`${formatTime(s.since)} · ${stay}`, noteFor(s, notes)].filter(Boolean).join('\n')}
                chevron={!privacy}
                onPress={privacy ? undefined : () => openPlace(s.location)}
                onLongPress={() => editParkingNote(s)}
              />
            );
          })}
        </Section>
      ))}
    </Screen>
  );
}
