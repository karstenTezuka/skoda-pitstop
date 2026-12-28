import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatDayHeading, formatDuration, formatKm, formatTime } from '@/domain/format';
import { aggregateKmPerL, tripCostPaise, tripKmPerL } from '@/domain/fuel';
import { buildJournal, daySummary, type JournalFilter, type JournalItem } from '@/domain/journal';
import { formatPaise } from '@/domain/money';
import { noteFor } from '@/domain/parking';
import { purposeOf, routeLabel, startOfDay, startOfMonth, startOfWeek, summarizeTrips, tripsBetween, type TripFilter } from '@/domain/trips';
import { useCar } from '@/hub/car-store';
import { useFilteredTrips, useNow, useParkingHistory } from '@/hub/hooks';
import { useLog } from '@/hub/log-store';
import { useSettings } from '@/hub/settings-store';
import { useAlerts } from '@/hub/use-alerts';
import type { Trip } from '@/model/types';
import { Icon } from '@/ui/icon';
import { EVENT_META } from '@/ui/event-meta';
import { ChipBar, DayHeader, pick, StoryCard, TimelineItem } from '@/ui/journal';
import { openPlace } from '@/ui/maps';
import { Metric } from '@/ui/metric';
import { RangeCalendar, type DateRange } from '@/ui/range-calendar';
import { EmptyState, Screen } from '@/ui/screen';
import { LoadingState, SyncBanner } from '@/ui/status';
import { AppText } from '@/ui/text';
import { radius, SERIF, spacing, useTheme } from '@/ui/theme';

const DAY_MS = 24 * 60 * 60 * 1000;
type RangeKey = 'week' | 'month' | 'lastMonth' | 'all' | 'custom';
const rangeFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const monthFmt = new Intl.DateTimeFormat('en-IN', { month: 'long' });

const RANGE_OPTIONS: { value: RangeKey; label: string }[] = [
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'lastMonth', label: 'Last month' },
  { value: 'all', label: 'All time' },
  { value: 'custom', label: 'Custom range…' },
];
const PURPOSE_OPTIONS: { value: TripFilter; label: string }[] = [
  { value: 'all', label: 'All trips' },
  { value: 'personal', label: 'Personal' },
  { value: 'business', label: 'Business' },
];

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
  if (custom.from === 0) return 'All time';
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

export default function JournalScreen() {
  const theme = useTheme();
  const now = useNow(60_000);
  const trips = useFilteredTrips();
  const spots = useParkingHistory();
  const alerts = useAlerts();
  const purposes = useLog((s) => s.tripPurposes);
  const notes = useLog((s) => s.parkingNotes);
  const purpose = useSettings((s) => s.tripFilter);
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
  const [filter, setFilter] = useState<JournalFilter>('all');
  const [open, setOpen] = useState(true);

  const data = useMemo(() => {
    if (!trips) return null;
    const [from, to] = rangeBounds(range, custom, now);
    const recent = tripsBetween(trips, from, to);
    const totals = summarizeTrips(recent);
    const kmPerL = aggregateKmPerL(recent, tankL);
    const longest = recent.reduce<Trip | null>((best, t) => (!best || t.distanceKm > best.distanceKm ? t : best), null);
    let best: { trip: Trip; kmPerL: number } | null = null;
    for (const t of recent) {
      const e = t.distanceKm >= 5 ? tripKmPerL(t, tankL) : null;
      if (e != null && (!best || e > best.kmPerL)) best = { trip: t, kmPerL: e };
    }
    const days = buildJournal({ trips, spots, alerts, from, to, filter });
    const tripDays = new Set(trips.map((t) => startOfDay(t.startTs)));
    return { totals, kmPerL, longest, best, days, tripDays, count: recent.length };
  }, [trips, spots, alerts, range, custom, now, tankL, filter]);

  if (!data) {
    return (
      <Screen refreshing={status === 'syncing'} onRefresh={refresh}>
        {status === 'syncing' ? (
          <LoadingState title="Loading your journal…" />
        ) : status === 'error' ? (
          <EmptyState title="Couldn’t load your journal" message={error ?? 'Something went wrong.'} action={{ label: 'Try again', onPress: refresh }} />
        ) : (
          <EmptyState title="Nothing here yet" message="Trips, parking and alerts appear here after your first drive." />
        )}
      </Screen>
    );
  }

  const { totals, kmPerL, longest, best, days, tripDays } = data;
  const span = rangeLabel(range, custom, now);
  const costPerKm = kmPerL ? pricePaise / kmPerL : null;
  const events = totals.suddenBrakes + totals.suddenAccels + totals.speedings + totals.sharpTurns;
  const showHighlights = (filter === 'all' || filter === 'trips') && longest != null;

  function tripItem(t: Trip, last: boolean) {
    const cost = tripCostPaise(t, tankL, pricePaise);
    return (
      <TimelineItem
        key={`trip:${t.id}`}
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

  function itemFor(item: JournalItem, last: boolean) {
    if (item.kind === 'trip') return tripItem(item.trip, last);
    if (item.kind === 'parking') {
      const s = item.spot;
      const label = privacy ? 'Parked spot' : (s.location.label ?? `${s.location.lat.toFixed(4)}, ${s.location.lon.toFixed(4)}`);
      const stay = s.until != null ? `for ${formatDuration(Math.max(0, (s.until - s.since) / 1000))}` : 'now';
      const note = noteFor(s, notes);
      return (
        <TimelineItem
          key={item.id}
          icon="parkingsign.circle.fill"
          tone="gray"
          title={`Parked · ${label}`}
          meta={[formatTime(s.since), stay, note].filter(Boolean).join(' · ')}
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
        key={item.id}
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

  const emptyTitle = filter === 'all' ? 'Nothing in this period' : `No ${filter} in this period`;

  return (
    <Screen
      refreshing={status === 'syncing'}
      onRefresh={refresh}
      stickyHeaderIndices={[2]}>
      <SyncBanner />

      <View style={[styles.totals, { backgroundColor: theme.card }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${span} totals`}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((v) => !v)}
          style={styles.totalsHead}>
          <View style={styles.flex}>
            <AppText variant="footnote" color="secondaryLabel" weight="600">
              {span.toUpperCase()}
            </AppText>
            <AppText variant="title2" tabular style={{ fontFamily: SERIF }}>
              {formatKm(totals.distanceKm, 1)} km · {totals.count} {totals.count === 1 ? 'trip' : 'trips'}
            </AppText>
          </View>
          <Icon name={open ? 'chevron.up' : 'chevron.down'} size={14} tintColor={theme.secondaryLabel} weight="semibold" />
        </Pressable>
        {open ? (
          <View style={styles.totalsBody}>
            <View style={styles.metrics}>
              <Metric size="small" value={formatDuration(totals.drivingS + totals.idleS)} caption="On the road" />
              <Metric size="small" value={kmPerL ? kmPerL.toFixed(1) : '—'} unit={kmPerL ? 'km/l' : undefined} caption="Economy" />
              <Metric
                size="small"
                value={costPerKm ? `~₹${Math.round(costPerKm / 100)}` : '—'}
                unit={costPerKm ? '/km' : undefined}
                kind="estimated"
                caption={`At ${formatPaise(pricePaise)}/L`}
              />
            </View>
            <AppText variant="footnote" color="secondaryLabel" tabular>
              {totals.avgScore != null ? `Driving score ${Math.round(totals.avgScore)}/100` : 'No driving score yet'} · {events} {events === 1 ? 'event' : 'events'}
              {totals.drivingS > 0 ? ` · ${Math.round((totals.idleS / (totals.drivingS + totals.idleS)) * 100)}% idling` : ''}
            </AppText>
          </View>
        ) : null}
        <View style={[styles.links, { borderTopColor: theme.separator }]}>
          <Link label="Insights" icon="chart.xyaxis.line" onPress={() => router.push('/trips/insights')} />
          <Link label="Parking history" icon="parkingsign" onPress={() => router.push('/car/parking')} />
          <Link label="Driving alerts" icon="bell" onPress={() => router.push('/trips/alerts')} />
        </View>
      </View>

      <ChipBar
        chips={[
          { key: 'all', label: 'All', selected: filter === 'all', onPress: () => setFilter('all') },
          { key: 'trips', label: 'Trips', selected: filter === 'trips', onPress: () => setFilter('trips') },
          { key: 'parking', label: 'Parking', selected: filter === 'parking', onPress: () => setFilter('parking') },
          { key: 'alerts', label: 'Alerts', selected: filter === 'alerts', onPress: () => setFilter('alerts') },
          {
            key: 'range',
            label: span,
            menu: true,
            onPress: () =>
              pick('Show', RANGE_OPTIONS, (v) => {
                if (v === 'custom') setPicking(true);
                else setRange(v);
              }),
          },
          {
            key: 'purpose',
            label: PURPOSE_OPTIONS.find((o) => o.value === purpose)?.label ?? 'All trips',
            menu: true,
            onPress: () => pick('Trips to show', PURPOSE_OPTIONS, (v) => updateSettings({ tripFilter: v })),
          },
        ]}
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

      {showHighlights && longest ? (
        <StoryCard
          eyebrow="Longest trip"
          title={routeLabel(longest, privacy)}
          lines={[`${formatKm(longest.distanceKm, 1)} km · ${formatDuration(longest.drivingS + longest.idleS)} · ${formatDayHeading(startOfDay(longest.startTs), now)}`]}
          onPress={() => router.push(`/trips/${longest.id}`)}
        />
      ) : null}
      {showHighlights && best && best.trip.id !== longest?.id ? (
        <StoryCard
          eyebrow="Best economy"
          tone="green"
          title={`${best.kmPerL.toFixed(1)} km/l`}
          lines={[`${routeLabel(best.trip, privacy)} · ${formatDayHeading(startOfDay(best.trip.startTs), now)}`]}
          onPress={() => router.push(`/trips/${best.trip.id}`)}
        />
      ) : null}

      {days.length === 0 ? (
        <EmptyState title={emptyTitle} message="Drive somewhere, or pick a wider range, and pull to refresh." />
      ) : (
        days.map((day) => (
          <View key={day.dayTs}>
            <DayHeader title={formatDayHeading(day.dayTs, now)} summary={daySummary(day)} />
            {day.items.map((item, i) => itemFor(item, i === day.items.length - 1))}
          </View>
        ))
      )}
    </Screen>
  );
}

function Link({ label, icon, onPress }: { label: string; icon: 'chart.xyaxis.line' | 'parkingsign' | 'bell'; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={6} style={styles.link}>
      <Icon name={icon} size={14} tintColor={theme.blue} weight="semibold" />
      <AppText variant="footnote" weight="600" color="blue">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  totals: {
    borderRadius: radius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  totalsHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  totalsBody: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  metrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  links: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
});
