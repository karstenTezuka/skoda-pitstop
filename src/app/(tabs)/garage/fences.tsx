import { router } from 'expo-router';
import { Switch } from 'react-native';

import { describeDays, formatClock, type TimeFence } from '@/domain/fences';
import { useFences } from '@/hub/fence-store';
import { useSettings } from '@/hub/settings-store';
import { Row, Section } from '@/ui/list';
import { Screen } from '@/ui/screen';

function windowLabel(f: TimeFence): string {
  return `${formatClock(f.startMin)}–${formatClock(f.endMin)} · ${describeDays(f.days)}`;
}

export default function FencesScreen() {
  const geofences = useFences((s) => s.geofences);
  const timeFences = useFences((s) => s.timeFences);
  const setEnabled = useFences((s) => s.setEnabled);
  const privacy = useSettings((s) => s.privacyMode);

  return (
    <Screen>
      <Section
        header="Geofences"
        footer="Get an alert when a trip starts inside the area and ends outside it, for example when the car leaves home.">
        {geofences.map((f) => (
          <Row
            key={f.id}
            icon="mappin.and.ellipse"
            iconBackground={f.enabled ? 'blue' : 'gray'}
            title={privacy ? 'Geofence' : f.name}
            subtitle={`${f.radiusKm} km radius`}
            onPress={() => router.push({ pathname: '/fence', params: { kind: 'geo', id: f.id } })}
            accessory={<Switch value={f.enabled} onValueChange={(v) => setEnabled(f.id, v)} accessibilityLabel={`${f.name} on`} />}
          />
        ))}
        <Row icon="plus.circle.fill" title="Add geofence" onPress={() => router.push({ pathname: '/fence', params: { kind: 'geo' } })} />
      </Section>

      <Section
        header="Time fences"
        footer="Get an alert when a trip starts inside the window, for example the car being driven at night. Alerts arrive after the next sync and say when the trip started.">
        {timeFences.map((f) => (
          <Row
            key={f.id}
            icon="clock.badge.exclamationmark"
            iconBackground={f.enabled ? 'indigo' : 'gray'}
            title={f.name}
            subtitle={windowLabel(f)}
            onPress={() => router.push({ pathname: '/fence', params: { kind: 'time', id: f.id } })}
            accessory={<Switch value={f.enabled} onValueChange={(v) => setEnabled(f.id, v)} accessibilityLabel={`${f.name} on`} />}
          />
        ))}
        <Row icon="plus.circle.fill" title="Add time fence" onPress={() => router.push({ pathname: '/fence', params: { kind: 'time' } })} />
      </Section>
    </Screen>
  );
}
