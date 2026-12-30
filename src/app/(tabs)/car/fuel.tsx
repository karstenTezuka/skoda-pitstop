import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { fuelReadings, fuelSeries, fuelStats, rangeStart, refuelPoints, type FuelRange } from '@/domain/fuel-history';
import { useCar } from '@/hub/car-store';
import { useNow, useTelemetry } from '@/hub/hooks';
import { useSettings } from '@/hub/settings-store';
import { Card } from '@/ui/card';
import { Segmented } from '@/ui/form';
import { FuelChart } from '@/ui/fuel-chart';
import { Icon } from '@/ui/icon';
import { Metric } from '@/ui/metric';
import { EmptyState, Grid, GridItem, Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { spacing, useTheme } from '@/ui/theme';

const RANGES: { value: FuelRange; label: string }[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'quarter', label: '3 months' },
  { value: 'all', label: 'All' },
];
const DAY_MS = 24 * 60 * 60 * 1000;
const dayFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });

export default function FuelHistoryScreen() {
  const theme = useTheme();
  const now = useNow(60_000);
  const trips = useCar((s) => s.snapshot?.trips);
  const telemetry = useTelemetry();
  const tankL = useSettings((s) => s.tankL);
  const [range, setRange] = useState<FuelRange>('month');
  // How many windows back from today (0 = the latest).
  const [back, setBack] = useState(0);

  const readings = useMemo(() => fuelReadings(trips ?? [], telemetry), [trips, telemetry]);
  const first = readings[0]?.ts ?? null;
  const windowStart = rangeStart(range, now, first);
  const len = now - windowStart;
  const to = range === 'all' ? now : now - back * len;
  const from = range === 'all' ? windowStart : windowStart - back * len;
  const canBack = range !== 'all' && first != null && from > first;
  const canForward = range !== 'all' && back > 0;

  const points = useMemo(() => fuelSeries(readings, from, to, range), [readings, from, to, range]);
  const stats = useMemo(() => fuelStats(readings, from, to), [readings, from, to]);
  const refuels = useMemo(() => refuelPoints(readings), [readings]);

  if (readings.length === 0) {
    return (
      <Screen>
        <EmptyState title="No fuel history yet" message="Fuel levels are recorded at the start and end of every trip." />
      </Screen>
    );
  }

  const days = Math.max(1, Math.round((to - from) / DAY_MS));
  const usedL = stats.usedPerDayPct != null ? (stats.usedPerDayPct / 100) * tankL : null;

  return (
    <Screen>
      <Segmented<FuelRange>
        options={RANGES}
        value={range}
        onChange={(v) => {
          setRange(v);
          setBack(0);
        }}
      />

      <View style={styles.stepper}>
        <Step icon="chevron.left" label="Earlier" disabled={!canBack} onPress={() => setBack((b) => b + 1)} />
        <AppText variant="subhead" weight="600" align="center" style={styles.flex}>
          {`${dayFmt.format(from)} – ${dayFmt.format(to)}`}
        </AppText>
        <Step icon="chevron.right" label="Later" disabled={!canForward} onPress={() => setBack((b) => Math.max(0, b - 1))} />
      </View>

      <Card title="Fuel level" icon="fuelpump.fill" tint="orange" trailing={range === 'week' ? 'Every reading' : days > 45 ? `Every ${Math.round(days / 30)} days` : 'Daily'}>
        {points.length === 0 ? (
          <AppText variant="callout" color="secondaryLabel">
            No readings in this period.
          </AppText>
        ) : (
          <FuelChart points={points} from={from} to={to} refuels={refuels} showTime={range === 'week'} color={theme.orange} />
        )}
        <View style={styles.legend}>
          <View style={[styles.ring, { borderColor: theme.green }]} />
          <AppText variant="caption" color="secondaryLabel">
            Fill-up
          </AppText>
        </View>
      </Card>

      <Grid>
        <GridItem>
          <Card title="Fill-ups" icon="fuelpump.fill" tint="green">
            <Metric value={String(stats.refuels)} caption={`in ${days} ${days === 1 ? 'day' : 'days'}`} size="small" />
          </Card>
        </GridItem>
        <GridItem>
          <Card title="Lowest" icon="exclamationmark.triangle.fill" tint="red">
            <Metric value={stats.lowestPct != null ? String(Math.round(stats.lowestPct)) : '—'} unit={stats.lowestPct != null ? '%' : undefined} size="small" />
          </Card>
        </GridItem>
      </Grid>

      <Card title="Fuel used" icon="drop.fill" tint="orange">
        <Metric
          value={usedL != null ? usedL.toFixed(1) : '—'}
          unit={usedL != null ? 'L / day' : undefined}
          kind="estimated"
          caption={stats.usedPerDayPct != null ? `About ${stats.usedPerDayPct.toFixed(1)}% of the ${tankL} L tank a day, fill-ups left out` : 'Needs two readings'}
          size="small"
        />
      </Card>
    </Screen>
  );
}

function Step({ icon, label, disabled, onPress }: { icon: 'chevron.left' | 'chevron.right'; label: string; disabled: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      style={[styles.step, { backgroundColor: theme.card, opacity: disabled ? 0.35 : 1 }]}>
      <Icon name={icon} size={16} tintColor={theme.blue} weight="semibold" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  step: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm },
  ring: { width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
});
