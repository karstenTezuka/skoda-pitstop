import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatDayHeading, formatDuration, formatKm, formatTime } from '@/domain/format';
import { aggregateKmPerL, tripCostPaise } from '@/domain/fuel';
import { comparePeriods } from '@/domain/insights';
import { formatPaise } from '@/domain/money';
import { groupTripsByDay, purposeOf, routeLabel, startOfDay, startOfMonth, startOfWeek, summarizeTrips, tripsBetween, type TripFilter } from '@/domain/trips';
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
import { RangeCalendar, type DateRange } from '@/ui/range-calendar';
import { RangePills } from '@/ui/range-pills';
import { AppText } from '@/ui/text';
import { spacing } from '@/ui/theme';

const FILTERS: { value: TripFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'personal', label: 'Personal' },
  { value: 'business', label: 'Business' },
];
const DAY_MS = 24 * 60 * 60 * 1000;
type RangeKey = 'week' | 'month' | 'lastMonth' | 'all' | 'custom';
const rangeFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const monthFmt = new Intl.DateTimeFormat('en-IN', { month: 'long' });

function prevMonthStart(now: number): number {
  const d = new Date(startOfMonth(now));
  d.setMonth(d.getMonth() - 1);
  return d.getTime();
}

/** [from, to) for a range. Calendar periods, so totals match bills and the MySkoda app. */
function rangeBounds(key: RangeKey, custom: DateRange | null, now: number): [number, number] {
  if (key === 'week') return [startOfWeek(now), now + 1];
  if (key === 'lastMonth') return [prevMonthStart(now), startOfMonth(now)];
  if (key === 'all') return [0, now + 1];
  if (key === 'custom' && custom) return [custom.from, custom.to];
  return [startOfMonth(now), now + 1];
}

function customLabel(custom: DateRange): string {
  if (custom.from === 0) return 'All trips';
  const last = custom.to - DAY_MS;
  return last === custom.from ? rangeFmt.format(custom.from) : `${rangeFmt.format(custom.from)} – ${rangeFmt.format(last)}`;
}

function rangeLabel(key: RangeKey, custom: DateRange | null, now: number): string {
  if (key === 'week') return 'This week';
  if (key === 'lastMonth') return monthFmt.format(prevMonthStart(now));
  if (key === 'all') return 'All time';
  if (key === 'custom' && custom) return customLabel(custom);
  return 'This month';
}

/** Mid-sentence form for captions: "this week", "in November", "from 20 – 26 Dec". */
function rangePhrase(key: RangeKey, custom: DateRange | null, now: number): string {
  if (key === 'week') return 'this week';
  if (key === 'lastMonth') return `in ${monthFmt.format(prevMonthStart(now))}`;
  if (key === 'all') return 'so far';
  if (key === 'custom' && custom) {
    if (custom.from === 0) return 'so far';
    return custom.to - custom.from === DAY_MS ? `on ${customLabel(custom)}` : `from ${customLabel(custom)}`;
  }
  return 'this month';
}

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
  const [range, setRange] = useState<RangeKey>('month');
  const [custom, setCustom] = useState<DateRange | null>(null);
  const [picking, setPicking] = useState(false);

  const data = useMemo(() => {
    if (!trips) return null;
    // Same stretch of last week, matching Insights, so a Wednesday isn't compared with a whole week.
    // This week / this month: compare with the same stretch of the period before (as on Insights).
    const compare = range === 'week' || range === 'month' ? comparePeriods(trips, now, range) : null;
    // The chosen range narrows every card and the list.
    const [from, to] = rangeBounds(range, custom, now);
    const recent = tripsBetween(trips, from, to);
    const month = summarizeTrips(recent);
    const kmPerL = aggregateKmPerL(recent, tankL);
    const longest = recent.reduce<Trip | null>((best, t) => (!best || t.distanceKm > best.distanceKm ? t : best), null);
    const days = groupTripsByDay(recent);
    const tripDays = new Set(trips.map((t) => startOfDay(t.startTs)));
    return { compare, month, kmPerL, longest, days, tripDays };
  }, [trips, now, tankL, range, custom]);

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

  const { compare, month, kmPerL, longest, days, tripDays } = data;
  const span = rangeLabel(range, custom, now);
  const spanShort = rangePhrase(range, custom, now);
  // From the rounded figures people see (92 vs 88 reads +4, as on Insights), and never "−0 km".
  const deltaKm = compare ? Math.round(compare.current.distanceKm) - Math.round(compare.previous.distanceKm) : null;
  const costPerKm = kmPerL ? pricePaise / kmPerL : null;

  return (
    <Screen refreshing={status === 'syncing'} onRefresh={refresh}>
      <SyncBanner />
      <Segmented<TripFilter>
        options={FILTERS}
        value={filter}
        onChange={(v) => updateSettings({ tripFilter: v })}
      />

      <RangePills<RangeKey>
        options={[
          { value: 'week', label: 'This week' },
          { value: 'month', label: 'This month' },
          { value: 'lastMonth', label: 'Last month' },
          { value: 'all', label: 'All time' },
          { value: 'custom', label: range === 'custom' && custom ? customLabel(custom) : 'Custom', calendar: true },
        ]}
        value={range}
        onChange={(v) => (v === 'custom' ? setPicking(true) : setRange(v))}
      />
      <RangeCalendar
        visible={picking}
        initial={custom}
        tripDays={tripDays}
        now={now}
        onCancel={() => setPicking(false)}
        onApply={(r) => {
          setCustom(r);
          setRange('custom');
          setPicking(false);
        }}
      />

      <Card title={span} icon="calendar" tint="teal">
        <View style={styles.statsRow}>
          <Metric
            value={formatKm(month.distanceKm, 1)}
            unit="km"
            caption={
              deltaKm != null
                ? `${deltaKm >= 0 ? '+' : '−'}${formatKm(Math.abs(deltaKm))} km vs this point last ${range === 'week' ? 'week' : 'month'}`
                : `${month.count} ${month.count === 1 ? 'trip' : 'trips'}`
            }
          />
          <Metric
            size="small"
            value={formatDuration(month.drivingS + month.idleS)}
            caption={deltaKm != null ? `${month.count} ${month.count === 1 ? 'trip' : 'trips'}` : 'On the road'}
          />
        </View>
      </Card>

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
        <Card title={`Longest trip, ${span.toLowerCase()}`} icon="trophy.fill" tint="yellow" onPress={() => router.push(`/trips/${longest.id}`)}>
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
        {`Showing ${span.toLowerCase()}.`}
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
