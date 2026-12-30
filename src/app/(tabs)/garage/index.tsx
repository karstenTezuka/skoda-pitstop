import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useMemo } from 'react';
import type { IconName } from '@/ui/icon';
import { Alert, Pressable, Share, StyleSheet, Switch, View } from 'react-native';

import { resetVwClient, vwClient } from '@/cloud/provider';
import { FEATURES } from '@/config/features';
import { ensurePermission } from '@/notify/notifications';
import { logbookCsv, tripsCsv } from '@/domain/export';
import { formatDate, formatKm, maskId } from '@/domain/format';
import { tripCostPaise } from '@/domain/fuel';
import { formatPaise, rupeesToPaise } from '@/domain/money';
import { reminderDoneKey } from '@/domain/notify';
import { describeDue, type DueState } from '@/domain/reminders';
import { kmPerDay } from '@/domain/trends';
import { vehicleInfo } from '@/domain/vehicle';
import { useCar } from '@/hub/car-store';
import { useLogEntries, useNow, useReminders } from '@/hub/hooks';
import { useLog } from '@/hub/log-store';
import { useSettings, type Appearance } from '@/hub/settings-store';
import type { ReminderKind } from '@/model/types';
import { DEMO_CAR_LABELS, DEMO_CARS, type DemoCar } from '@/sources/mock';
import { Card } from '@/ui/card';
import { Chips, Segmented } from '@/ui/form';
import { Row, Section } from '@/ui/list';
import { Pill } from '@/ui/pill';
import { promptText } from '@/ui/prompt';
import { Screen } from '@/ui/screen';
import { SyncBanner } from '@/ui/status';
import { AppText } from '@/ui/text';
import { spacing, type ColorName } from '@/ui/theme';

const REMINDER_ICON: Record<ReminderKind, { icon: IconName; color: ColorName }> = {
  insurance: { icon: 'checkmark.shield.fill', color: 'indigo' },
  puc: { icon: 'aqi.medium', color: 'green' },
  warranty: { icon: 'seal.fill', color: 'blue' },
  service: { icon: 'wrench.and.screwdriver.fill', color: 'orange' },
  connectivity: { icon: 'antenna.radiowaves.left.and.right', color: 'teal' },
  custom: { icon: 'bell.fill', color: 'purple' },
};

const STATE_COLOR: Record<DueState, ColorName> = { ok: 'secondaryLabel', soon: 'orange', overdue: 'red' };

export default function GarageScreen() {
  const now = useNow(60_000);
  const profile = useCar((s) => s.snapshot?.profile);
  const odometerKm = useCar((s) => s.snapshot?.telemetry.odometerKm ?? null);
  const refresh = useCar((s) => s.refresh);
  const hydrate = useCar((s) => s.hydrate);
  const wipe = useCar((s) => s.wipe);
  const linked = useCar((s) => s.linked);
  const setLinked = useCar((s) => s.setLinked);

  function deleteAll() {
    Alert.alert('Delete all car history?', 'Removes stored trips, events and the car profile from this phone. Your logbook stays. This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => wipe() },
    ]);
  }
  const reminders = useReminders(now);
  const settings = useSettings();
  const regNo = settings.regNoOverride || profile?.regNo || '';
  const trips = useCar((s) => s.snapshot?.trips);
  // Recent km a day, to say roughly when a km-based service falls due.
  const pace = useMemo(() => (trips ? kmPerDay(trips, now) : null), [trips, now]);
  /** "· around 17 May 2027 at your pace", or a note that the time limit will come first. */
  function serviceEta(kmLeft: number | null): string {
    if (!pace || kmLeft == null || kmLeft <= 0) return '';
    const eta = now + (kmLeft / pace) * 86_400_000;
    const byTime = (settings.lastServiceTs ?? now) + settings.serviceIntervalMonths * 30.44 * 86_400_000;
    return eta > byTime ? ` · the ${settings.serviceIntervalMonths}-month limit comes first at your pace` : ` · around ${formatDate(eta)} at your pace`;
  }
  const purposes = useLog((s) => s.tripPurposes);
  const { fills, expenses } = useLogEntries();

  function exportTrips() {
    const list = trips ?? [];
    if (list.length === 0) return Alert.alert('No trips yet', 'Trips appear after your car syncs.');
    Share.share({
      title: 'Skoda Pitstop trips',
      message: tripsCsv(list, purposes, (t) => tripCostPaise(t, settings.tankL, settings.fuelPricePaise)),
    });
  }

  function exportLogbook() {
    if (fills.length + expenses.length === 0) return Alert.alert('Logbook is empty', 'Add a fill-up or expense first.');
    Share.share({ title: 'Skoda Pitstop logbook', message: logbookCsv(fills, expenses) });
  }

  function signOut() {
    Alert.alert('Sign out of MySkoda?', 'Skoda Pitstop will show the sign-in screen. Your car history, logbook and settings stay on this phone for when you sign in again.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await vwClient().signOut();
          resetVwClient();
          setLinked(false);
        },
      },
    ]);
  }

  function editNumber(title: string, message: string, current: number, apply: (n: number) => void) {
    promptText({
      title,
      message,
      defaultValue: String(current),
      keyboardType: 'decimal-pad',
      onSubmit: (text) => {
        const n = Number(text.replace(/,/g, ''));
        if (Number.isFinite(n) && n > 0) apply(n);
      },
    });
  }

  function markServiceDone() {
    Alert.alert('Mark service done?', `Resets the schedule from today${odometerKm != null ? ` at ${formatKm(odometerKm)} km` : ''}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Mark done',
        onPress: () => {
          settings.update({ lastServiceTs: Date.now(), lastServiceKm: odometerKm });
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          router.push({ pathname: '/add-entry', params: { type: 'expense' } });
        },
      },
    ]);
  }

  // Same naming as the Car tab, and no stray separators when VW leaves a field empty.
  const car = profile ? vehicleInfo(profile) : null;
  const carDetails = car ? [car.trim, car.engine, car.gearbox].filter(Boolean).join(' · ') : '';

  return (
    <Screen>
      <SyncBanner />
      {profile ? (
        <Card>
          <View style={styles.vehicleHeader}>
            <View style={styles.flex}>
              <AppText variant="title2">{car?.displayName}</AppText>
              {carDetails ? (
                <AppText variant="subhead" color="secondaryLabel">
                  {carDetails}
                </AppText>
              ) : null}
            </View>
            {profile.colour ? <Pill label={profile.colour} color="blue" icon="paintpalette.fill" /> : null}
          </View>
          <View style={styles.idRow}>
            <IdBlock
              label="Registration"
              value={!regNo ? 'Add' : settings.privacyMode ? maskId(regNo, 2, 2) : regNo}
              tint={!regNo}
              onPress={() =>
                promptText({
                  title: 'Registration number',
                  message: 'As on your number plate, e.g. KA01AB1234. Leave empty to use the one from your Skoda account.',
                  defaultValue: settings.regNoOverride ?? '',
                  onSubmit: (text) => {
                    const v = text.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
                    settings.update({ regNoOverride: v || null });
                  },
                })
              }
            />
            <IdBlock label="VIN" value={profile.vin ? maskId(profile.vin) : '—'} />
          </View>
          {profile.connectedSince ? (
            <AppText variant="footnote" color="secondaryLabel">
              Connected since {formatDate(profile.connectedSince)}
            </AppText>
          ) : null}
        </Card>
      ) : null}

      <Section header="Documents & reminders" footer="Insurance, PUC and warranty dates come from your Skoda account. You'll get reminders 30, 7 and 1 days before.">
        {reminders.length === 0 ? (
          <Row title="Nothing due yet" subtitle="Dates appear here after your car first syncs." />
        ) : null}
        {reminders.map((r) => {
          const meta = REMINDER_ICON[r.reminder.kind];
          const done = r.reminder.dueTs != null && reminderDoneKey(r.reminder.id, r.reminder.dueTs) in settings.doneReminders;
          return (
            <Row
              key={r.reminder.id}
              icon={meta.icon}
              iconBackground={meta.color}
              title={r.reminder.title}
              subtitle={
                r.reminder.dueTs
                  ? formatDate(r.reminder.dueTs)
                  : r.reminder.dueKm
                    ? `At ${formatKm(r.reminder.dueKm)} km${serviceEta(r.kmLeft)}`
                    : undefined
              }
              value={done ? 'Done' : describeDue(r)}
              valueColor={done ? 'green' : STATE_COLOR[r.state]}
            />
          );
        })}
      </Section>

      <Section header="Service">
        <Row
          title="Interval"
          value={`${formatKm(settings.serviceIntervalKm)} km / ${settings.serviceIntervalMonths} mo`}
          chevron
          onPress={() =>
            editNumber('Service interval', 'Kilometres between services (see your service booklet).', settings.serviceIntervalKm, (n) =>
              settings.update({ serviceIntervalKm: Math.round(n) })
            )
          }
        />
        <Row
          title="Last service"
          value={settings.lastServiceTs ? formatDate(settings.lastServiceTs) : 'Not logged'}
        />
        <Row icon="checkmark.circle.fill" title="Mark service done" onPress={markServiceDone} />
      </Section>

      <Section header="Appearance" footer="Auto follows your phone's light or dark setting.">
        <View style={styles.appearance}>
          <Segmented<Appearance>
            options={[
              { value: 'auto', label: 'Auto' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            value={settings.appearance}
            onChange={(v) => settings.update({ appearance: v })}
          />
        </View>
      </Section>

      <Section header="Car settings">
        <Row
          title="Tank size"
          value={`${settings.tankL} L`}
          chevron
          onPress={() => editNumber('Tank size', 'Litres, from your owner’s manual.', settings.tankL, (n) => settings.update({ tankL: n }))}
        />
        <Row
          title="Fuel price"
          value={`${formatPaise(settings.fuelPricePaise)}/L`}
          chevron
          onPress={() =>
            editNumber('Fuel price', 'Rupees per litre. Updated automatically when you log a fill-up.', settings.fuelPricePaise / 100, (n) =>
              settings.update({ fuelPricePaise: rupeesToPaise(n) })
            )
          }
        />
      </Section>

      <Section header="Alerts" footer="Choose which alerts notify you. Geofences and time windows are checked on this phone after each sync.">
        <Row icon="bell.badge.fill" iconBackground="red" title="Alert notifications" chevron onPress={() => router.push('/garage/alerts')} />
        <Row icon="mappin.and.ellipse" iconBackground="blue" title="Geofences & time alerts" chevron onPress={() => router.push('/garage/fences')} />
      </Section>

      <Section header="Privacy & data" footer="Everything stays on this phone. Privacy mode hides your registration and place names, handy for screenshots.">
        <Row
          icon="bell.fill"
          iconBackground="orange"
          title="Reminders"
          subtitle="Notify before documents and service are due"
          accessory={
            <Switch
              value={settings.notificationsEnabled}
              onValueChange={async (v) => {
                if (v && !(await ensurePermission())) {
                  Alert.alert('Notifications are off', 'Enable notifications for Skoda Pitstop in iOS Settings to get reminders.');
                  return;
                }
                settings.update({ notificationsEnabled: v });
              }}
            />
          }
        />
        <Row
          title="Privacy mode"
          accessory={<Switch value={settings.privacyMode} onValueChange={(v) => settings.update({ privacyMode: v })} />}
        />
        {FEATURES.demo ? (
          <Row
            title="Demo data"
            subtitle="Development builds only: sample car, trips and logbook"
            accessory={
              <Switch
                value={settings.demoMode}
                onValueChange={(v) => {
                  settings.update({ demoMode: v });
                  // Drop the other mode's snapshot first, so sample data never lingers on screen.
                  useCar.setState({ snapshot: null, lastSyncTs: null });
                  if (v) refresh();
                  else hydrate().then(refresh);
                }}
              />
            }
          />
        ) : null}
        {FEATURES.demo && settings.demoMode ? (
          <View style={styles.demoCars}>
            <AppText variant="footnote" color="secondaryLabel">
              Demo car
            </AppText>
            <Chips
              options={(Object.keys(DEMO_CAR_LABELS) as DemoCar[]).map((value) => ({ value, label: DEMO_CAR_LABELS[value] }))}
              value={settings.demoCar}
              onChange={(demoCar) => {
                const tankL = vehicleInfo(DEMO_CARS[demoCar]).spec.tankL;
                settings.update({ demoCar, ...(tankL ? { tankL } : {}) });
                refresh();
              }}
            />
          </View>
        ) : null}
        <Row icon="square.and.arrow.up" title="Export trips (CSV)" subtitle="With Business/Personal, places and est. fuel cost" onPress={exportTrips} />
        <Row icon="square.and.arrow.up" title="Export logbook (CSV)" onPress={exportLogbook} />
        <Row icon="trash" title="Delete all car history" destructive onPress={deleteAll} />
      </Section>

      <Section header="Skoda account" footer="Reads live data from your own MySkoda account. Everything stays on this phone.">
        {linked ? (
          <>
            <Row icon="checkmark.circle.fill" iconBackground="green" title="MySkoda" value="Connected" />
            <Row icon="stethoscope" iconBackground="teal" title="Cloud diagnostics" chevron onPress={() => router.push('/diagnostics')} />
            <Row icon="rectangle.portrait.and.arrow.right" title="Sign out" destructive onPress={signOut} />
          </>
        ) : (
          <Row icon="info.circle.fill" iconBackground="gray" title="Not connected" subtitle="Turn off demo data to sign in" />
        )}
      </Section>

      <AppText variant="footnote" color="secondaryLabel" align="center">
        Skoda Pitstop {Constants.expoConfig?.version ?? ''} · Not affiliated with Skoda
      </AppText>
    </Screen>
  );
}

function IdBlock({ label, value, tint, onPress }: { label: string; value: string; tint?: boolean; onPress?: () => void }) {
  const body = (
    <>
      <AppText variant="caption" color="secondaryLabel">
        {label.toUpperCase()}
      </AppText>
      <AppText variant="headline" tabular numberOfLines={1} color={tint ? 'blue' : 'label'}>
        {value}
      </AppText>
    </>
  );
  if (!onPress) return <View style={styles.flex}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value}`} onPress={onPress} hitSlop={8} style={styles.flex}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  appearance: { padding: spacing.md },
  demoCars: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  vehicleHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  idRow: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  flex: {
    flex: 1,
  },
});
