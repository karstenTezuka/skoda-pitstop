import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatDayHeading, formatDuration, formatKm } from '@/domain/format';
import { aggregateKmPerL, tripKmPerL } from '@/domain/fuel';
import { buildJournal, daySummary, type JournalFilter } from '@/domain/journal';
import { formatPaise } from '@/domain/money';
import { routeLabel, startOfDay, startOfMonth, startOfWeek, summarizeTrips, tripsBetween, type TripFilter } from '@/domain/trips';
import { useCar } from '@/hub/car-store';
import { useFilteredTrips, useNow, useParkingHistory } from '@/hub/hooks';
import { useSettings } from '@/hub/settings-store';
import { useAlerts } from '@/hub/use-alerts';
import type { Trip } from '@/model/types';
import { BarChart } from '@/ui/charts';
import { Segmented } from '@/ui/form';
import { Icon } from '@/ui/icon';
import { ChipBar, DayHeader, pick, StoryCard } from '@/ui/journal';
import { JournalEntry } from '@/ui/journal-entry';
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

  const [rFrom, rTo] = rangeBounds(range, custom, now);
  const weeks = weeklyBars(trips ?? [], now, rFrom, rTo);
  const emptyTitle = filter === 'all' ? 'Nothing in this period' : `No ${filter} in this period`;

  return (
    <Screen
      refreshing={status === 'syncing'}
      onRefresh={refresh}
      stickyHeaderIndices={[3]}>
      <SyncBanner />

      <View style={styles.rangeRow}>
        <View style={styles.flex}>
          <Segmented<RangeKey>
            options={[
              { value: 'week', label: 'Week' },
              { value: 'month', label: 'Month' },
              { value: 'lastMonth', label: monthFmt.format(prevMonthStart(now)).slice(0, 3) },
              { value: 'all', label: 'All' },
            ]}
            value={range}
            onChange={(v) => setRange(v)}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={range === 'custom' && custom ? `Custom range, ${customLabel(custom)}` : 'Custom date range'}
          onPress={() => setPicking(true)}
          style={[
            styles.calButton,
            range === 'custom' ? { backgroundColor: theme.blue } : { backgroundColor: theme.card, borderColor: theme.separator },
          ]}>
          <Icon name="calendar" size={18} tintColor={range === 'custom' ? theme.onAccent : theme.blue} />
        </Pressable>
      </View>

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
            <BarChart
              color={theme.blue}
              height={48}
              data={weeks.map((w) => ({ label: w.label, value: w.km, highlight: w.inRange }))}
              formatValue={(v) => String(Math.round(v))}
              onSelect={(i) => {
                setCustom({ from: weeks[i].from, to: weeks[i].to });
                setRange('custom');
              }}
            />
            <View style={styles.metrics}>
              <Tap label="Distance trend" onPress={() => router.push('/trend/km')}>
                <Metric size="small" value={formatDuration(totals.drivingS + totals.idleS)} caption="On the road" />
              </Tap>
              <Tap label="Economy trend" onPress={() => router.push('/trend/kmpl')}>
                <Metric size="small" value={kmPerL ? kmPerL.toFixed(1) : '—'} unit={kmPerL ? 'km/l' : undefined} caption="Economy" />
              </Tap>
              <Metric
                size="small"
                value={costPerKm ? `~₹${Math.round(costPerKm / 100)}` : '—'}
                unit={costPerKm ? '/km' : undefined}
                kind="estimated"
                caption={`At ${formatPaise(pricePaise)}/L`}
              />
            </View>
            <View style={styles.trendChips}>
              <TrendChip
                label={totals.avgScore != null ? `Score ${Math.round(totals.avgScore)}` : 'Score —'}
                onPress={() => router.push('/trend/score')}
              />
              <TrendChip label={`${events} ${events === 1 ? 'event' : 'events'}`} onPress={() => router.push('/trend/events')} />
              <TrendChip
                label={totals.drivingS > 0 ? `${Math.round((totals.idleS / (totals.drivingS + totals.idleS)) * 100)}% idle` : 'Idle —'}
                onPress={() => router.push('/trend/idle')}
              />
            </View>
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
            {day.items.map((item, i) => (
              <JournalEntry key={item.id} item={item} last={i === day.items.length - 1} />
            ))}
          </View>
        ))
      )}
    </Screen>
  );
}

/** Last six calendar weeks (Mon–Sun), oldest first. Tap a bar to show that week. */
function weeklyBars(trips: Trip[], now: number, rFrom: number, rTo: number) {
  const thisWeek = startOfWeek(now);
  return Array.from({ length: 6 }, (_, k) => {
    const from = new Date(thisWeek);
    from.setDate(from.getDate() - 7 * (5 - k));
    const to = new Date(from);
    to.setDate(to.getDate() + 7);
    const km = tripsBetween(trips, from.getTime(), to.getTime()).reduce((sum, t) => sum + t.distanceKm, 0);
    return { label: rangeFmt.format(from.getTime()), km, from: from.getTime(), to: to.getTime(), inRange: from.getTime() < rTo && to.getTime() > rFrom };
  });
}

function Tap({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6}>
      {children}
    </Pressable>
  );
}

function TrendChip({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, open trend`}
      onPress={onPress}
      style={({ pressed }) => [styles.trendChip, { backgroundColor: theme.fillTertiary, opacity: pressed ? 0.6 : 1 }]}>
      <AppText variant="footnote" weight="600" tabular>
        {label}
      </AppText>
      <Icon name="chart.xyaxis.line" size={12} tintColor={theme.secondaryLabel} weight="semibold" />
    </Pressable>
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
  rangeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  calButton: {
    width: 44,
    height: 44,
    borderRadius: radius.control,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  trendChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  trendChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, minHeight: 32, borderRadius: radius.pill },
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
