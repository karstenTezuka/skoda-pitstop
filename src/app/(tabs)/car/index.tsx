import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { buildJournal } from '@/domain/journal';
import { useAlerts } from '@/hub/use-alerts';
import { StoryCard } from '@/ui/journal';
import { JournalEntry } from '@/ui/journal-entry';

import { openDoors } from '@/domain/alerts';
import { batteryStatus } from '@/domain/battery';
import { formatAge, formatDuration, formatKm, formatSince } from '@/domain/format';
import { describeDue } from '@/domain/reminders';
import { startOfDay, startOfWeek, summarizeTrips, tripsBetween, weekDailyDistance } from '@/domain/trips';
import { useCar } from '@/hub/car-store';
import { noteFor } from '@/domain/parking';
import { useFuel, useNow, useParkingHistory, useReminders, useUnloggedRefuels } from '@/hub/hooks';
import { useLog } from '@/hub/log-store';
import { useSettings } from '@/hub/settings-store';
import { DEMO_TICK_MS } from '@/hub/use-demo-drive';
import { useDrivingNow } from '@/hub/use-driving-now';
import type { CabinStatus } from '@/model/types';
import { Card } from '@/ui/card';
import { CarHero } from '@/ui/car-hero';
import { BarChart, RingGauge, Sparkline } from '@/ui/charts';
import { DrivingNowCard } from '@/ui/drive-cluster';
import { Metric } from '@/ui/metric';
import { openDirections } from '@/ui/maps';
import { editParkingNote } from '@/ui/parking-note';
import { Pill } from '@/ui/pill';
import { EmptyState, Grid, GridItem, Screen } from '@/ui/screen';
import { LoadingState, SyncBanner } from '@/ui/status';
import { AppText } from '@/ui/text';
import { SERIF, severityColor, spacing, useTheme } from '@/ui/theme';

const WEEKDAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function capitalize(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

function signalCaption(bars: number | null): string {
  return bars == null ? 'Signal unknown' : `Signal ${bars}/5`;
}

/** "Outside · AC on, set 20.5 °C, fan 2" from whatever the car reports. */
function climateCaption(c: CabinStatus): string {
  const parts = ['Outside'];
  if (c.acOn != null) parts.push(c.acOn ? 'AC on' : 'AC off');
  if (c.acSetC != null) parts.push(`set ${c.acSetC.toFixed(1)} °C`);
  if (c.acOn && c.blower) parts.push(`fan ${c.blower}`);
  return parts.length > 1 ? `${parts[0]} · ${parts.slice(1).join(', ')}` : 'Outside, last reading';
}

export default function CarScreen() {
  const theme = useTheme();
  const now = useNow();
  const snapshot = useCar((s) => s.snapshot);
  const status = useCar((s) => s.status);
  const error = useCar((s) => s.error);
  const refresh = useCar((s) => s.refresh);
  const demoMode = useSettings((s) => s.demoMode);
  const privacy = useSettings((s) => s.privacyMode);
  const fuel = useFuel();
  const reminders = useReminders(now);
  const refuels = useUnloggedRefuels(now);
  const spots = useParkingHistory();
  const alerts = useAlerts();
  const notes = useLog((s) => s.parkingNotes);
  // Only what the header needs from the live feed, so per-second ticks don't re-render the screen.
  const live = useCar(
    useShallow((s) => {
      const t = s.live ?? s.snapshot?.telemetry;
      return { engineOn: t?.engineOn ?? false, minute: t ? Math.floor(t.ts / 60_000) : null };
    })
  );

  const week = useMemo(() => {
    if (!snapshot) return null;
    const from = startOfWeek(now);
    return {
      summary: summarizeTrips(tripsBetween(snapshot.trips, from, now + 1)),
      // Monday to Sunday, like the totals above the bars.
      daily: weekDailyDistance(snapshot.trips, now),
      today: startOfDay(now),
      todaySummary: summarizeTrips(tripsBetween(snapshot.trips, startOfDay(now), now + 1)),
    };
  }, [snapshot, now]);

  // The latest three things that happened, from the same feed as the Journal tab.
  const latest = useMemo(() => {
    if (!snapshot) return [];
    const items = buildJournal({ trips: snapshot.trips, spots, alerts, from: 0, to: now + 1, filter: 'all' });
    return items.flatMap((d) => d.items).slice(0, 3);
  }, [snapshot, spots, alerts, now]);

  if (!snapshot) {
    return (
      <Screen refreshing={status === 'syncing'} onRefresh={refresh}>
        {status === 'error' ? (
          <EmptyState title="Couldn’t load your car" message={error ?? 'Something went wrong.'} action={{ label: 'Try again', onPress: refresh }} />
        ) : (
          <LoadingState title="Loading your car…" message="Fetching the latest status from Skoda." />
        )}
      </Screen>
    );
  }

  const { telemetry, parking, batteryHistory } = snapshot;
  // Doors, climate and signal: only in-built (eSIM) cars report these.
  const cabin = telemetry.cabin ?? null;
  const doorsOpen = cabin ? openDoors(cabin.doors) : [];
  const doorsKnown = cabin ? Object.values(cabin.doors).some((d) => d != null) : false;
  const battery = telemetry.batteryV != null ? batteryStatus(telemetry.batteryV, telemetry.engineOn) : null;
  const fuelColor = fuel ? (fuel.pct < 15 ? theme.red : fuel.pct < 25 ? theme.orange : theme.green) : theme.gray;
  const due = reminders.filter((r) => r.state !== 'ok').slice(0, 2);
  const refuel = refuels[refuels.length - 1];
  // The spot the car is in now, for its note (the history's newest open stay).
  const spot = spots[0]?.until == null ? spots[0] : undefined;
  const note = spot ? noteFor(spot, notes) : undefined;
  // Stored history can load before the car has ever reported (ts 0): show unknowns, never made-up values.
  const hasReading = live.minute != null && live.minute > 0;

  return (
    <Screen refreshing={status === 'syncing'} onRefresh={refresh}>
      <SyncBanner />
      <CarHero profile={snapshot.profile} />
      <View style={styles.statusRow}>
        {hasReading ? (
          <Pill
            label={live.engineOn ? 'Engine on' : 'Parked'}
            color={live.engineOn ? 'green' : 'gray'}
            icon={live.engineOn ? 'engine.combustion.fill' : 'parkingsign'}
          />
        ) : null}
        {demoMode ? <Pill label="Demo data" color="purple" icon="sparkles" /> : null}
        <AppText variant="footnote" color="secondaryLabel" style={styles.updated}>
          {hasReading && live.minute != null ? `Updated ${formatAge(Math.min(live.minute * 60_000, now), now)}` : 'No reading from the car yet'}
        </AppText>
      </View>

      {hasReading ? (
        <AppText variant="title3" style={styles.sentence}>
          {live.engineOn
            ? 'Driving now.'
            : parking
              ? `Parked${privacy ? '' : parking.location.label ? ` at ${parking.location.label}` : ''} for ${formatSince(parking.since, now)}.`
              : 'Parked.'}
        </AppText>
      ) : null}

      {week ? (
        <StoryCard
          eyebrow="Today so far"
          title={week.todaySummary.count > 0 ? `${formatKm(week.todaySummary.distanceKm, 1)} km in ${week.todaySummary.count} ${week.todaySummary.count === 1 ? 'trip' : 'trips'}` : 'No drives yet today'}
          lines={
            week.todaySummary.count > 0
              ? [`${formatDuration(week.todaySummary.drivingS + week.todaySummary.idleS)} on the road${week.todaySummary.avgScore != null ? ` · score ${Math.round(week.todaySummary.avgScore)}` : ''}`]
              : fuel
                ? [`${Math.round(fuel.pct)}% fuel, about ${formatKm(fuel.rangeKm)} km of range`]
                : undefined
          }
          onPress={() => router.navigate('/trips')}
        />
      ) : null}

      {live.engineOn ? <DrivingNow /> : null}

      {live.engineOn ? (
        <Card title="Live location" icon="location.fill" tint="blue" onPress={() => router.push('/car/track')}>
          <AppText variant="subhead" color="secondaryLabel">
            Follow your car on the map while it drives.
          </AppText>
        </Card>
      ) : null}

      {fuel ? (
        <Card title="Fuel" icon="fuelpump.fill" tint="orange" trailing={formatAge(fuel.ts, now)} onPress={() => router.push('/car/fuel')} accessibilityLabel="Fuel, open fuel history">
          <View style={styles.fuelRow}>
            <RingGauge progress={fuel.pct / 100} color={fuelColor}>
              <AppText variant="title2" tabular style={{ color: fuelColor }}>
                {Math.round(fuel.pct)}%
              </AppText>
            </RingGauge>
            <View style={styles.fuelText}>
              <Metric value={`~${formatKm(fuel.rangeKm)}`} unit="km" kind="estimated" caption="Range" />
              <AppText variant="subhead" color="secondaryLabel" tabular>
                {fuel.litres.toFixed(1)} L of {fuel.tankL} L · {fuel.kmPerL.toFixed(1)} km/l
              </AppText>
            </View>
          </View>
          {fuel.low ? (
            <AppText variant="footnote" color="red" weight="600">
              Fuel is low. Plan a stop at the pump.
            </AppText>
          ) : null}
        </Card>
      ) : null}

      {refuel ? (
        <Card
          title="Filled up?"
          icon="fuelpump.circle.fill"
          tint="blue"
          onPress={() =>
            router.push({
              pathname: '/add-entry',
              params: {
                type: 'fuel',
                litres: refuel.litres.toFixed(1),
                odometer: refuel.odometerKm != null ? String(refuel.odometerKm) : '',
                ts: String(refuel.ts),
              },
            })
          }>
          <AppText variant="subhead">
            Fuel went from {Math.round(refuel.fromPct)}% to {Math.round(refuel.toPct)}% {formatAge(refuel.ts, now)}. Add
            what you paid to track costs.
          </AppText>
        </Card>
      ) : null}

      {latest.length > 0 ? (
        <View>
          {latest.map((item, i) => (
            <JournalEntry key={item.id} item={item} last={i === latest.length - 1} />
          ))}
          <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.navigate('/trips')} style={styles.seeAll}>
            <AppText variant="subhead" weight="600" color="blue">
              See all in Journal
            </AppText>
          </Pressable>
        </View>
      ) : null}

      <Grid>
        <GridItem>
          <Card title="Odometer" icon="gauge.with.dots.needle.67percent" tint="blue" onPress={() => router.push('/trend/km')} accessibilityLabel="Odometer, open distance trend">
            <Metric
              size="small"
              value={telemetry.odometerKm != null ? formatKm(telemetry.odometerKm) : '—'}
              unit={telemetry.odometerKm != null ? 'km' : undefined}
              caption={week && week.summary.count > 0 ? `+${formatKm(week.summary.distanceKm)} km this week` : undefined}
            />
          </Card>
        </GridItem>
        <GridItem>
          <Card title="Battery" icon="minus.plus.batteryblock.fill" tint="green">
            <Metric
              size="small"
              value={telemetry.batteryV != null ? telemetry.batteryV.toFixed(1) : '—'}
              unit={telemetry.batteryV != null ? 'V' : undefined}
              caption={battery?.label}
              captionColor={battery?.severity === 'ok' ? 'secondaryLabel' : battery?.severity === 'warn' ? 'orange' : 'red'}
            />
            <Sparkline values={batteryHistory.map((p) => p.value)} color={severityColor(theme, battery?.severity ?? 'neutral')} width={130} height={24} />
          </Card>
        </GridItem>
        <GridItem>
          <Card
            title="Engine"
            icon="engine.combustion.fill"
            tint={telemetry.milOn ? 'red' : 'indigo'}
            accessibilityLabel="Engine status. Opens the warning lights guide."
            onPress={() => router.push('/car/warnings')}>
            <Metric
              size="small"
              value={telemetry.milOn == null ? '—' : telemetry.milOn ? 'Check' : 'No faults'}
              caption={
                telemetry.milOn == null
                  ? 'No reading yet'
                  : telemetry.milOn
                  ? `Warning light on for ${formatKm(telemetry.distanceWithMilKm ?? 0)} km`
                  : telemetry.distanceSinceDtcClearKm != null
                    ? `${formatKm(telemetry.distanceSinceDtcClearKm)} km since last fault clear`
                    : 'Warning light off'
              }
              captionColor={telemetry.milOn ? 'red' : 'secondaryLabel'}
            />
          </Card>
        </GridItem>
        <GridItem>
          <Card title="Temperature" icon="thermometer.medium" tint="teal">
            <Metric
              size="small"
              value={telemetry.coolantC != null ? String(Math.round(telemetry.coolantC)) : '—'}
              unit={telemetry.coolantC != null ? '°C' : undefined}
              caption={
                telemetry.coolantC == null
                  ? 'No reading yet'
                  : live.engineOn
                    ? `Coolant · intake ${telemetry.intakeAirC ?? '—'} °C`
                    : 'Coolant, last reading'
              }
            />
          </Card>
        </GridItem>
        {cabin ? (
          <GridItem>
            <Card title="Doors" icon={doorsOpen.length > 0 ? 'door.left.hand.open' : 'door.left.hand.closed'} tint={doorsOpen.length > 0 ? 'orange' : 'green'}>
              <Metric
                size="small"
                value={doorsKnown ? (doorsOpen.length === 0 ? 'All closed' : doorsOpen.length === 1 ? 'One open' : `${doorsOpen.length} open`) : '—'}
                caption={doorsOpen.length > 0 ? capitalize(doorsOpen.join(', ')) : signalCaption(telemetry.signalBars)}
                captionColor={doorsOpen.length > 0 ? 'orange' : 'secondaryLabel'}
              />
            </Card>
          </GridItem>
        ) : null}
        {cabin ? (
          <GridItem>
            <Card title="Climate" icon="fan.fill" tint="teal">
              <Metric
                size="small"
                value={cabin.ambientC != null ? cabin.ambientC.toFixed(1) : '—'}
                unit={cabin.ambientC != null ? '°C' : undefined}
                caption={climateCaption(cabin)}
              />
            </Card>
          </GridItem>
        ) : null}
      </Grid>

      {/* While driving, the last parked spot is stale; the Live location card above takes its place. */}
      {parking && !live.engineOn ? (
        <Card
          title="Parked"
          icon="parkingsign.circle.fill"
          tint="blue"
          trailing={formatSince(parking.since, now)}
          accessibilityLabel={`Parked at ${privacy ? 'your parked spot' : (parking.location.label ?? 'last known spot')}. Open walking directions.`}
          onPress={() => openDirections(parking.location)}>
          <View style={styles.parkRow}>
            <View style={styles.flex}>
              <AppText variant="title3">{privacy ? 'Parked spot' : (parking.location.label ?? 'Last known spot')}</AppText>
              {!privacy ? (
                <AppText variant="footnote" color="secondaryLabel" tabular>
                  {parking.location.lat.toFixed(4)}, {parking.location.lon.toFixed(4)}
                </AppText>
              ) : null}
            </View>
            <Pill label="Directions" color="blue" icon="arrow.triangle.turn.up.right.diamond.fill" />
          </View>
          {note ? <AppText variant="subhead">{note}</AppText> : null}
          <View style={styles.parkActions}>
            {spot ? (
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => editParkingNote(spot)}>
                <AppText variant="subhead" color="blue">
                  {note ? 'Edit note' : 'Add note'}
                </AppText>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.push('/car/parking')}>
              <AppText variant="subhead" color="blue">
                History
              </AppText>
            </Pressable>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.push('/car/track')}>
              <AppText variant="subhead" color="blue">
                Live map
              </AppText>
            </Pressable>
          </View>
        </Card>
      ) : null}

      {week ? (
        <Card title="This week" icon="chart.bar.fill" tint="teal" onPress={() => router.navigate('/trips')}>
          <View style={styles.weekStats}>
            <Metric size="small" value={formatKm(week.summary.distanceKm)} unit="km" caption={`${week.summary.count} trips`} />
            <Metric
              size="small"
              value={week.summary.avgScore != null ? String(Math.round(week.summary.avgScore)) : '—'}
              caption="Driving score"
            />
            <Metric size="small" value={String(week.summary.suddenBrakes)} caption="Hard stops" />
          </View>
          <BarChart
            color={theme.teal}
            data={week.daily.map((d) => ({
              label: WEEKDAY[new Date(d.dayTs).getDay()],
              value: d.km,
              highlight: d.dayTs === week.today,
            }))}
          />
        </Card>
      ) : null}

      <Card title="Coming up" icon="bell.badge.fill" tint="purple" onPress={() => router.navigate('/garage')}>
        {due.length === 0 ? (
          <AppText variant="subhead" color="secondaryLabel">
            Nothing due in the next 30 days.
          </AppText>
        ) : (
          due.map((r) => (
            <View key={r.reminder.id} style={styles.dueRow}>
              <AppText variant="headline" style={styles.flex}>
                {r.reminder.title}
              </AppText>
              <AppText variant="subhead" color={r.state === 'overdue' ? 'red' : 'orange'} tabular>
                {describeDue(r)}
              </AppText>
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}

/** The live cluster; subscribes to the live feed on its own so only it re-renders each tick. */
function DrivingNow() {
  const data = useDrivingNow();
  if (!data) return null;
  return <DrivingNowCard {...data} onExpand={() => router.push('/cluster')} smoothingMs={DEMO_TICK_MS} />;
}

const styles = StyleSheet.create({
  sentence: {
    fontFamily: SERIF,
  },
  seeAll: {
    alignSelf: 'flex-start',
    paddingLeft: 46,
    paddingVertical: spacing.xs,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  updated: {
    flex: 1,
    textAlign: 'right',
  },
  fuelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl,
  },
  fuelText: {
    flex: 1,
    gap: spacing.sm,
  },
  parkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  parkActions: {
    flexDirection: 'row',
    gap: spacing.xl,
  },
  weekStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  flex: {
    flex: 1,
  },
});
