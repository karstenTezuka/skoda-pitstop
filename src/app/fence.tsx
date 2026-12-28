import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { centreOptions, describeDays, EVERY_DAY, formatClock, GEOFENCE_RADII_KM, parseClock } from '@/domain/fences';
import { useCar } from '@/hub/car-store';
import { useFences } from '@/hub/fence-store';
import { useSettings } from '@/hub/settings-store';
import type { GeoPoint } from '@/model/types';
import { Chips, Field, Segmented, SwitchField } from '@/ui/form';
import { Row, Section } from '@/ui/list';
import { AppText } from '@/ui/text';
import { radius, spacing, useTheme } from '@/ui/theme';

const DAY_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const DAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Add or edit a geofence (kind=geo) or time fence (kind=time); `id` edits an existing one. */
export default function FenceScreen() {
  const theme = useTheme();
  const { kind, id } = useLocalSearchParams<{ kind: 'geo' | 'time'; id?: string }>();
  const existingGeo = useFences((s) => s.geofences.find((f) => f.id === id));
  const existingTime = useFences((s) => s.timeFences.find((f) => f.id === id));
  const { saveGeofence, saveTimeFence, remove } = useFences.getState();
  const trips = useCar((s) => s.snapshot?.trips);
  const parked = useCar((s) => s.snapshot?.parking?.location ?? null);
  const privacy = useSettings((s) => s.privacyMode);
  const isGeo = kind !== 'time';
  const editing = Boolean(existingGeo || existingTime);

  const options = useMemo(() => centreOptions(trips ?? [], parked), [trips, parked]);
  const [name, setName] = useState(existingGeo?.name ?? existingTime?.name ?? (isGeo ? 'Home' : 'Night'));
  const [enabled, setEnabled] = useState(existingGeo?.enabled ?? existingTime?.enabled ?? true);
  // Geofence
  const [center, setCenter] = useState<GeoPoint | null>(existingGeo?.center ?? options[0]?.point ?? null);
  const [radiusKm, setRadiusKm] = useState(String(existingGeo?.radiusKm ?? 1));
  // Time fence
  const [start, setStart] = useState(formatClock(existingTime?.startMin ?? 23 * 60));
  const [end, setEnd] = useState(formatClock(existingTime?.endMin ?? 6 * 60));
  const [days, setDays] = useState<number[]>(existingTime?.days ?? EVERY_DAY);

  const startMin = parseClock(start);
  const endMin = parseClock(end);
  const valid = name.trim() !== '' && (isGeo ? center != null : startMin != null && endMin != null && days.length > 0);
  const centreKey = options.find((o) => center && o.point.lat === center.lat && o.point.lon === center.lon)?.key ?? 'custom';

  function save() {
    if (!valid) return;
    if (isGeo && center) saveGeofence({ id: existingGeo?.id, name: name.trim(), center, radiusKm: Number(radiusKm), enabled });
    if (!isGeo && startMin != null && endMin != null)
      saveTimeFence({ id: existingTime?.id, name: name.trim(), startMin, endMin, days, enabled });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  }

  function confirmDelete() {
    const fenceId = existingGeo?.id ?? existingTime?.id;
    if (!fenceId) return;
    Alert.alert(`Delete ${name}?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          remove(fenceId);
          router.back();
        },
      },
    ]);
  }

  function toggleDay(d: number) {
    Haptics.selectionAsync();
    setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));
  }

  const overnight = startMin != null && endMin != null && endMin < startMin;

  return (
    <>
      <Stack.Screen
        options={{
          title: `${editing ? 'Edit' : 'New'} ${isGeo ? 'geofence' : 'time fence'}`,
          headerLeft: () => (
            <Pressable accessibilityRole="button" hitSlop={12} onPress={() => router.back()}>
              <AppText variant="body" color="blue">
                Cancel
              </AppText>
            </Pressable>
          ),
          headerRight: () => (
            <Pressable accessibilityRole="button" hitSlop={12} disabled={!valid} onPress={save}>
              <AppText variant="body" weight="600" style={{ color: valid ? theme.blue : theme.tertiaryLabel }}>
                Save
              </AppText>
            </Pressable>
          ),
        }}
      />
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        // No automaticallyAdjustKeyboardInsets: with the glass header it scrolled the top row out of sight.
        // These short forms fit above the keyboard; drag down to dismiss it.
        keyboardDismissMode="interactive">
        <Section>
          <Field label="Name" value={name} onChangeText={setName} placeholder={isGeo ? 'Home' : 'Night'} keyboardType="default" />
          <SwitchField label="Alerts on" value={enabled} onValueChange={setEnabled} />
        </Section>

        {isGeo ? (
          <>
            <View style={styles.block}>
              <AppText variant="footnote" color="secondaryLabel" style={styles.label}>
                CENTRE
              </AppText>
              {options.length === 0 && !center ? (
                <AppText variant="subhead" color="secondaryLabel" style={styles.label}>
                  No places yet. Drive somewhere first, then add a geofence around where you park.
                </AppText>
              ) : (
                <Chips
                  options={[
                    ...options.map((o) => ({ value: o.key, label: privacy && o.key !== 'parked' ? 'Saved place' : o.label })),
                    ...(centreKey === 'custom' && center ? [{ value: 'custom', label: 'Current centre' }] : []),
                  ]}
                  value={centreKey}
                  onChange={(k) => {
                    const o = options.find((x) => x.key === k);
                    if (o) setCenter(o.point);
                  }}
                />
              )}
            </View>
            <View style={styles.block}>
              <AppText variant="footnote" color="secondaryLabel" style={styles.label}>
                RADIUS
              </AppText>
              <Segmented options={GEOFENCE_RADII_KM.map((r) => ({ value: String(r), label: `${r} km` }))} value={radiusKm} onChange={setRadiusKm} />
            </View>
          </>
        ) : (
          <>
            <Section
              footer={
                startMin == null || endMin == null
                  ? 'Enter times as HH:MM, for example 23:00.'
                  : overnight
                    ? `Runs overnight, ending ${formatClock(endMin)} the next morning.`
                    : undefined
              }>
              <Field label="From" value={start} onChangeText={setStart} placeholder="23:00" keyboardType="numbers-and-punctuation" />
              <Field label="Until" value={end} onChangeText={setEnd} placeholder="06:00" keyboardType="numbers-and-punctuation" />
            </Section>
            <View style={styles.block}>
              <AppText variant="footnote" color="secondaryLabel" style={styles.label}>
                {`STARTS ON · ${days.length ? describeDays(days).toUpperCase() : 'NO DAYS'}`}
              </AppText>
              <View style={styles.days}>
                {DAY_LETTER.map((letter, d) => {
                  const on = days.includes(d);
                  return (
                    <Pressable
                      key={d}
                      accessibilityRole="checkbox"
                      accessibilityLabel={DAY_NAME[d]}
                      accessibilityState={{ checked: on }}
                      onPress={() => toggleDay(d)}
                      style={[styles.day, { backgroundColor: on ? theme.indigo : theme.card }]}>
                      <AppText variant="subhead" weight="600" style={{ color: on ? theme.onAccent : theme.label }}>
                        {letter}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </>
        )}

        {editing ? (
          <Section>
            <Row icon="trash" title={`Delete ${isGeo ? 'geofence' : 'time fence'}`} destructive onPress={confirmDelete} />
          </Section>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    gap: spacing.xl,
    paddingBottom: spacing.xxl * 2,
  },
  block: {
    gap: spacing.sm,
  },
  label: {
    paddingHorizontal: spacing.lg,
  },
  days: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  day: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
