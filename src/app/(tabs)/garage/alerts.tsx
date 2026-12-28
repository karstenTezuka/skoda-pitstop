import { Alert as Dialog, Linking, Switch } from 'react-native';

import { alertEnabled } from '@/domain/alerts';
import { useSettings } from '@/hub/settings-store';
import { testAlertNotification } from '@/notify/alerts';
import { sendTestNotification } from '@/notify/notifications';
import type { CarEventType } from '@/model/types';
import { EVENT_META } from '@/ui/event-meta';
import { Row, Section } from '@/ui/list';
import { promptText } from '@/ui/prompt';
import { Screen } from '@/ui/screen';

const GROUPS: { header: string; footer?: string; types: CarEventType[] }[] = [
  {
    header: 'Security',
    footer: 'Towing, impact, device removed and route deviation come from the telematics device in your car. Geofence and time fence alerts are checked by Skoda Pitstop (Garage › Geofences & time alerts).',
    types: ['tow', 'impact', 'dongle_removed', 'geofence', 'timefence', 'route_deviation'],
  },
  { header: 'Car health', types: ['low_fuel', 'low_battery', 'maintenance', 'insurance'] },
  {
    header: 'Driving',
    footer: 'Speeding over your limit and long idling are also worked out by Skoda Pitstop from each trip.',
    types: ['speeding', 'sudden_brake', 'sudden_accel', 'sharp_turn', 'idle'],
  },
  { header: 'Trips', types: ['engine_on', 'engine_off'] },
];

export default function AlertSettingsScreen() {
  const prefs = useSettings((s) => s.alertPrefs);
  const speedLimitKmh = useSettings((s) => s.speedLimitKmh);
  const notificationsEnabled = useSettings((s) => s.notificationsEnabled);
  const update = useSettings((s) => s.update);

  function editLimit() {
    promptText({
      title: 'Speed limit',
      message: 'Skoda Pitstop alerts you when a trip goes faster than this (30–200 km/h).',
      defaultValue: String(speedLimitKmh),
      keyboardType: 'number-pad',
      onSubmit: (text) => {
        const n = Number(text);
        if (Number.isFinite(n) && n >= 30 && n <= 200) update({ speedLimitKmh: Math.round(n) });
        else Dialog.alert('Speed limit unchanged', 'Enter a speed between 30 and 200 km/h.');
      },
    });
  }

  async function sendTest() {
    if (await sendTestNotification(testAlertNotification(), 10)) {
      Dialog.alert('Test on its way', 'It arrives in 10 seconds. Close Skoda Pitstop or lock your phone now to check it shows while the app is closed.');
    } else {
      Dialog.alert('Notifications are blocked', 'Allow notifications for Skoda Pitstop in Settings to get car alerts and reminders.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
    }
  }

  return (
    <Screen>
      {!notificationsEnabled ? (
        <Section footer="Notifications are off in Garage › Privacy & data. Alerts still show in the Trips alerts list.">
          <Row icon="bell.slash.fill" iconBackground="gray" title="Notifications off" />
        </Section>
      ) : null}
      <Section footer="Arrives in 10 seconds, so you can close the app or lock the phone first.">
        <Row icon="bell.badge.fill" iconBackground="red" title="Send a test notification" onPress={sendTest} />
      </Section>
      <Section header="Speed alert">
        <Row title="Alert above" value={`${speedLimitKmh} km/h`} chevron onPress={editLimit} />
      </Section>
      {GROUPS.map((g) => (
        <Section key={g.header} header={g.header} footer={g.footer}>
          {g.types.map((t) => (
            <Row
              key={t}
              icon={EVENT_META[t].icon}
              iconBackground={EVENT_META[t].color}
              title={EVENT_META[t].label}
              accessory={
                <Switch
                  value={alertEnabled(t, prefs)}
                  onValueChange={(v) => update({ alertPrefs: { ...prefs, [t]: v } })}
                  accessibilityLabel={`Notify about ${EVENT_META[t].label}`}
                />
              }
            />
          ))}
        </Section>
      ))}
    </Screen>
  );
}
