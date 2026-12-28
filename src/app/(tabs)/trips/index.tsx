import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatDayHeading, formatDuration, formatKm, formatTime } from '@/domain/format';
import { aggregateKmPerL, tripCostPaise } from '@/domain/fuel';
import { comparePeriods } from '@/domain/insights';
import { formatPaise } from '@/domain/money';
import { groupTripsByDay, purposeOf, routeLabel, startOfDay, summarizeTrips, tripsBetween, type TripFilter } from '@/domain/trips';
import { useCar } from '@/hub/car-store';
import { useFilteredTrips, useNow } from '@/hub/hooks';
import { useLog } from '@/hub/log-store';
import { useSettings } from '@/hub/settings-store';
import type { Trip } from '@/model/types';
import { Card } from '@/ui/card';
import { Segmented } from '@/ui/form';
import { Row, Section } from '@/ui/list';
import { Metric } from '@/ui/metric';
import { EmptyState, Grid, GridItem, Screen } from '@/ui/screen';
import { LoadingState, SyncBanner } from '@/ui/status';
import { DayStrip } from '@/ui/day-strip';
import { AppText } from '@/ui/text';
import { spacing } from '@/ui/theme';

const FILTERS: { value: TripFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'personal', label: 'Personal' },
  { value: 'business', label: 'Business' },
];
/** Days of history shown in the list; older trips stay in storage. */
const LIST_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export default function TripsScreen() {
  const now = useNow(60_000);
  const trips = useFilteredTrips();
  const purposes = useLog((s) => s.tripPurposes);
  const filter = useSettings((s) => s.tripFilter);
  const updateSettings = useSettings((s) => s.update);
  const status = useCar((s) => s.status);
  const error = useCar((s) => s.error);
  const refresh = useCar((s) => s.refresh);
  const tankL = useSettings((s) => s.tankL);
  const pricePaise = useSettings((s) => s.fuelPricePaise);
  const privacy = useSettings((s) => s.privacyMode);
  /** Start of the picked day, or null for the last 30 days. */
  const [day, setDay] = useState<number | null>(null);

  const data = useMemo(() => {
    if (!trips) return null;
    // Same stretch of last week, matching Insights, so a Wednesday isn't compared with a whole week.
    const { current: thisWeek, previous: lastWeek } = comparePeriods(trips, now, 'week');
    const allDays = groupTripsByDay(tripsBetween(trips, now - LIST_DAYS * DAY_MS, now + 1));
    // A picked day narrows every card and the list to that date; otherwise the last 30 days.
    const recent = day != null ? tripsBetween(trips, day, day + DAY_MS) : tripsBetween(trips, now - 30 * DAY_MS, now + 1);
    const month = summarizeTrips(recent);
    const kmPerL = aggregateKmPerL(recent, tankL);
    const longest = recent.reduce<Trip | null>((best, t) => (!best || t.distanceKm > best.distanceKm ? t : best), null);
    const days = day != null ? allDays.filter((d) => d.dayTs === day) : allDays;
    return { thisWeek, lastWeek, month, kmPerL, longest, days, allDays };
  }, [trips, now, tankL, day]);

  if (!data) {
    return (
      <Screen refreshing={status === 'syncing'} onRefresh={refresh}>
        {status === 'syncing' ? (
          <LoadingState title="Loading trips…" />
        ) : status === 'error' ? (
          <EmptyState title="Couldn’t load trips" message={error ?? 'Something went wrong.'} action={{ label: 'Try again', onPress: refresh }} />
        ) : (
          <EmptyState title="No trips yet" message="Trips appear here after your first drive." />
        )}
      </Screen>
    );
  }

  const { thisWeek, lastWeek, month, kmPerL, longest, days, allDays } = data;
  const dayLabel = day != null ? formatDayHeading(day, now) : null;
  const span = dayLabel ?? 'Last 30 days';
  // "today" / "yesterday" read lower-case mid-sentence; dates read "on Sat, 26 Dec".
  const spanShort = !dayLabel ? 'in 30 days' : /^(today|yesterday)$/i.test(dayLabel) ? dayLabel.toLowerCase() : `on ${dayLabel}`;
  // From the rounded figures people see (92 vs 88 reads +4, as on Insights), and never "−0 km".
  const deltaKm = Math.round(thisWeek.distanceKm) - Math.round(lastWeek.distanceKm);
  const costPerKm = kmPerL ? pricePaise / kmPerL : null;

  return (
    <Screen refreshing={status === 'syncing'} onRefresh={refresh}>
      <SyncBanner />
      <Segmented<TripFilter>
        options={FILTERS}
        value={filter}
        onChange={(v) => updateSettings({ tripFilter: v })}
      />

      {allDays.length > 0 ? <DayStrip days={allDays} value={day} onChange={setDay} /> : null}

      {day == null ? (
        <Card title="This week" icon="calendar" tint="teal">
          <View style={styles.statsRow}>
            <Metric
              value={formatKm(thisWeek.distanceKm)}
              unit="km"
              caption={`${deltaKm >= 0 ? '+' : '−'}${formatKm(Math.abs(deltaKm))} km vs this point last week`}
            />
            <Metric size="small" value={formatDuration(thisWeek.drivingS)} caption={`${thisWeek.count} trips`} />
          </View>
        </Card>
      ) : (
        <Card title={span} icon="calendar" tint="teal" trailing="Show all" onPress={() => setDay(null)}>
          <View style={styles.statsRow}>
            <Metric value={formatKm(month.distanceKm, 1)} unit="km" caption={`${month.count} ${month.count === 1 ? 'trip' : 'trips'}`} />
            <Metric size="small" value={formatDuration(month.drivingS + month.idleS)} caption="On the road" />
          </View>
        </Card>
      )}

      <Grid>
        <GridItem>
          <Card title="Economy" icon="leaf.fill" tint="green">
            <Metric size="small" value={kmPerL ? kmPerL.toFixed(1) : '—'} unit="km/l" caption={span} />
          </Card>
        </GridItem>
        <GridItem>
          <Card title="Fuel cost" icon="indianrupeesign.circle.fill" tint="orange">
            <Metric
              size="small"
              value={costPerKm ? `₹${(costPerKm / 100).toFixed(2)}` : '—'}
              unit="/km"
              kind="estimated"
              caption={`At ${formatPaise(pricePaise)}/L`}
            />
          </Card>
        </GridItem>
        <GridItem>
          <Card title="Driving" icon="steeringwheel" tint="indigo">
            <Metric
              size="small"
              value={month.avgScore != null ? String(Math.round(month.avgScore)) : '—'}
              unit="/100"
              caption={`${month.suddenBrakes + month.suddenAccels + month.speedings + month.sharpTurns} driving events ${spanShort}`}
            />
          </Card>
        </GridItem>
        <GridItem>
          <Card title="Idling" icon="hourglass" tint="pink">
            <Metric
              size="small"
              value={month.drivingS > 0 ? `${Math.round((month.idleS / (month.drivingS + month.idleS)) * 100)}%` : '—'}
              caption={`${formatDuration(month.idleS)} engine idle`}
            />
          </Card>
        </GridItem>
      </Grid>

      {longest ? (
        <Card title={day != null ? 'Longest trip that day' : 'Longest trip, last 30 days'} icon="trophy.fill" tint="yellow" onPress={() => router.push(`/trips/${longest.id}`)}>
          <AppText variant="headline">{routeLabel(longest, privacy)}</AppText>
          <AppText variant="subhead" color="secondaryLabel" tabular>
            {formatKm(longest.distanceKm, 1)} km · {formatDuration(longest.drivingS + longest.idleS)} · {formatDayHeading(startOfDay(longest.startTs), now)}
          </AppText>
        </Card>
      ) : null}

      {days.length === 0 ? (
        <EmptyState
          title={filter === 'all' ? `No trips ${spanShort}` : `No ${filter} trips ${spanShort}`}
          message={filter === 'business' ? 'Open a trip and mark it as Business.' : 'Drive somewhere and pull to refresh.'}
        />
      ) : (
        days.map((day) => (
          <Section key={day.dayTs} header={`${formatDayHeading(day.dayTs, now)} · ${formatKm(day.distanceKm, 1)} km`}>
            {day.trips.map((t) => {
              const cost = tripCostPaise(t, tankL, pricePaise);
              return (
                <Row
                  key={t.id}
                  title={routeLabel(t, privacy)}
                  subtitle={[
                    filter === 'all' && purposeOf(t, purposes) === 'business' ? 'Business' : null,
                    formatTime(t.startTs),
                    formatDuration(t.drivingS + t.idleS),
                    t.driverScore != null ? `score ${t.driverScore}` : null,
                    cost != null ? formatPaise(cost) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  value={`${formatKm(t.distanceKm, 1)} km`}
                  chevron
                  onPress={() => router.push(`/trips/${t.id}`)}
                />
              );
            })}
          </Section>
        ))
      )}
      <AppText variant="footnote" color="secondaryLabel" align="center" style={styles.footer}>
        {day != null ? `Showing ${dayLabel}. Tap the day again or All to see every trip.` : `Showing the last ${LIST_DAYS} days.`}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: spacing.lg,
  },
  footer: {
    marginTop: spacing.sm,
  },
});
