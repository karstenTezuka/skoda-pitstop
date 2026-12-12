import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatDuration, formatKm, formatMonth } from '@/domain/format';
import { comparePeriods, drivingEventTotal, type PeriodUnit } from '@/domain/insights';
import { formatPaise } from '@/domain/money';
import type { TripFilter } from '@/domain/trips';
import { useFilteredTrips, useNow } from '@/hub/hooks';
import { useInsights } from '@/hub/use-insights';
import { useSettings } from '@/hub/settings-store';
import { Card } from '@/ui/card';
import { Segmented } from '@/ui/form';
import { BarChart, PairedBarChart, Sparkline } from '@/ui/charts';
import { Row, Section } from '@/ui/list';
import { Metric } from '@/ui/metric';
import { EmptyState, Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { spacing, useTheme, type ColorName } from '@/ui/theme';

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const FILTERS: { value: TripFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'personal', label: 'Personal' },
  { value: 'business', label: 'Business' },
];

export default function InsightsScreen() {
  const theme = useTheme();
  const privacy = useSettings((s) => s.privacyMode);
  const filter = useSettings((s) => s.tripFilter);
  const updateSettings = useSettings((s) => s.update);
  const insights = useInsights();
  const trips = useFilteredTrips();
  const now = useNow(60_000);
  const [unit, setUnit] = useState<PeriodUnit>('week');
  const comparison = useMemo(() => comparePeriods(trips ?? [], now, unit), [trips, now, unit]);

  const priceRange = useMemo(() => {
    if (insights.prices.length < 2) return null;
    const vals = insights.prices.map((p) => p.pricePaise);
    return { min: Math.min(...vals), max: Math.max(...vals), latest: vals[vals.length - 1] };
  }, [insights.prices]);

  const filterControl = (
    <Segmented<TripFilter> options={FILTERS} value={filter} onChange={(v) => updateSettings({ tripFilter: v })} />
  );

  if (!insights.hasData) {
    return (
      <Screen>
        {filter !== 'all' ? filterControl : null}
        <EmptyState
          title="No insights yet"
          message={filter === 'all' ? 'Insights appear once you have some trip history.' : `No ${filter} trips yet.`}
        />
      </Screen>
    );
  }

  const { commute, busiest, economy, economyTrend, routes, weekday, months } = insights;

  return (
    <Screen>
      {filterControl}

      <PeriodCard comparison={comparison} unit={unit} onUnit={setUnit} />

      {commute && !privacy ? (
        <Card title="Your commute" icon="repeat" tint="indigo">
          <AppText variant="title3">
            {commute.route.from} → {commute.route.to}
          </AppText>
          <AppText variant="subhead" color="secondaryLabel" tabular>
            {formatDuration(commute.route.avgDurationS)} on average · about {commute.perWeek.toFixed(0)}× a week
          </AppText>
        </Card>
      ) : null}

      <Card title="Mileage trend" icon="leaf.fill" tint="green">
        {economy.length >= 2 ? (
          <>
            <View style={styles.trendRow}>
              <Metric
                size="small"
                value={economy[economy.length - 1].kmPerL.toFixed(1)}
                unit="km/l"
                caption="Most recent week"
              />
              {economyTrend != null ? (
                <Metric
                  size="small"
                  value={`${economyTrend >= 0 ? '+' : ''}${economyTrend.toFixed(1)}`}
                  unit="km/l"
                  caption={economyTrend >= 0 ? 'Improving' : 'Dropping'}
                  captionColor={economyTrend >= 0 ? 'green' : 'orange'}
                />
              ) : null}
            </View>
            <Sparkline values={economy.map((e) => e.kmPerL)} color={theme.green} width={280} height={40} />
            {economyTrend != null && economyTrend < -1 ? (
              <AppText variant="footnote" color="orange">
                Mileage is dropping — worth checking tyre pressure and driving style.
              </AppText>
            ) : null}
          </>
        ) : (
          <AppText variant="subhead" color="secondaryLabel">
            Need a couple of weeks of driving to show a trend.
          </AppText>
        )}
      </Card>

      {priceRange ? (
        <Card title="Fuel price you've paid" icon="indianrupeesign.circle.fill" tint="orange">
          <View style={styles.trendRow}>
            <Metric size="small" value={formatPaise(priceRange.latest)} unit="/L" caption="Latest fill" />
            <Metric
              size="small"
              value={`${formatPaise(priceRange.min)}–${formatPaise(priceRange.max)}`}
              caption="Range paid"
            />
          </View>
          <Sparkline values={insights.prices.map((p) => p.pricePaise)} color={theme.orange} width={280} height={32} />
        </Card>
      ) : null}

      <Card title="When you drive" icon="calendar" tint="teal">
        {busiest ? (
          <AppText variant="subhead" color="secondaryLabel">
            Busiest on {WEEKDAY[busiest.dow]} — {formatKm(busiest.km)} km across {busiest.trips} trips.
          </AppText>
        ) : null}
        <BarChart
          color={theme.teal}
          data={weekday.map((d) => ({ label: WEEKDAY_SHORT[d.dow], value: d.km, highlight: d.dow === busiest?.dow }))}
        />
      </Card>

      {!privacy && routes.length > 0 ? (
        <Section header="Frequent routes">
          {routes.map((r, i) => (
            <Row
              key={i}
              title={`${r.from} → ${r.to}`}
              subtitle={`${formatKm(r.totalKm)} km total · ${formatDuration(r.avgDurationS)} avg`}
              value={`${r.count}×`}
            />
          ))}
        </Section>
      ) : null}

      {months.length > 1 ? (
        <Card title="Monthly distance" icon="chart.bar.fill" tint="blue">
          <BarChart
            color={theme.blue}
            data={months.slice(-6).map((m, i, shown) => ({
              label: formatMonth(m.monthTs).split(' ')[0].slice(0, 3),
              value: m.km,
              highlight: i === shown.length - 1,
            }))}
            formatValue={(km) => `${formatKm(km)} km`}
          />
          <AppText variant="footnote" color="secondaryLabel">
            Last {Math.min(6, months.length)} months; this month so far.
          </AppText>
        </Card>
      ) : null}
    </Screen>
  );
}

function PeriodCard({
  comparison: c,
  unit,
  onUnit,
}: {
  comparison: ReturnType<typeof comparePeriods>;
  unit: PeriodUnit;
  onUnit: (u: PeriodUnit) => void;
}) {
  const theme = useTheme();
  const prevLabel = unit === 'week' ? 'last week' : 'last month';
  const score = (s: typeof c.current) => (s.avgScore != null ? Math.round(s.avgScore) : null);
  return (
    <Card title={unit === 'week' ? 'This week vs last' : 'This month vs last'} icon="arrow.left.arrow.right" tint="indigo">
      <Segmented<PeriodUnit>
        options={[
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
        ]}
        value={unit}
        onChange={onUnit}
      />
      {unit === 'week' ? (
        <PairedBarChart
          color={theme.indigo}
          data={c.days.map((d) => ({ label: WEEKDAY_SHORT[new Date(d.dayTs).getDay()], current: d.current, previous: d.previous }))}
        />
      ) : null}
      <View>
        <CompareRow label="Trips" current={c.current.count} previous={c.previous.count} format={String} />
        <CompareRow label="Distance" current={c.current.distanceKm} previous={c.previous.distanceKm} format={(v) => `${formatKm(v)} km`} />
        <CompareRow label="Driving time" current={c.current.drivingS} previous={c.previous.drivingS} format={formatDuration} />
        <CompareRow label="Driving score" current={score(c.current)} previous={score(c.previous)} format={String} higherIsBetter />
        <CompareRow
          label="Driving events"
          current={drivingEventTotal(c.current)}
          previous={drivingEventTotal(c.previous)}
          format={String}
          higherIsBetter={false}
        />
      </View>
      <AppText variant="footnote" color="secondaryLabel">
        Compared with the same stretch of {prevLabel}
        {unit === 'week' ? '; grey bars show all of last week' : ''}.
      </AppText>
    </Card>
  );
}

/** "42 km   ▲ from 30 km": the arrow is coloured only where more (or less) is clearly better. */
function CompareRow({
  label,
  current,
  previous,
  format,
  higherIsBetter,
}: {
  label: string;
  current: number | null;
  previous: number | null;
  format: (v: number) => string;
  higherIsBetter?: boolean;
}) {
  const diff = current != null && previous != null ? current - previous : null;
  const better = diff == null || diff === 0 || higherIsBetter == null ? null : diff > 0 === higherIsBetter;
  const color: ColorName = better == null ? 'secondaryLabel' : better ? 'green' : 'orange';
  return (
    <View style={styles.compareRow}>
      <AppText variant="subhead" style={styles.flex}>
        {label}
      </AppText>
      <AppText variant="subhead" weight="600" tabular>
        {current != null ? format(current) : '—'}
      </AppText>
      <AppText variant="footnote" color={color} tabular style={styles.delta}>
        {diff == null ? '' : diff === 0 ? 'same' : `${diff > 0 ? '▲' : '▼'} from ${format(previous!)}`}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  compareRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
    paddingVertical: 4,
  },
  flex: {
    flex: 1,
  },
  delta: {
    minWidth: 92,
    textAlign: 'right',
  },
  trendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.lg,
  },
});
