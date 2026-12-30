import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatPaise } from '@/domain/money';
import { bucketDays, shiftWindow, trendFirst, trendSeries, trendTotal, trendWindow, TRENDS, type TrendKind, type TrendRange } from '@/domain/trends';
import { useCar } from '@/hub/car-store';
import { useFilteredTrips, useLogEntries, useNow } from '@/hub/hooks';
import { useSettings } from '@/hub/settings-store';
import { Card } from '@/ui/card';
import { Segmented } from '@/ui/form';
import { Icon } from '@/ui/icon';
import { Metric } from '@/ui/metric';
import { EmptyState, Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { spacing, useTheme, type ColorName } from '@/ui/theme';
import { TrendChart } from '@/ui/trend-chart';

const RANGES: { value: TrendRange; label: string }[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'quarter', label: '3 months' },
  { value: 'all', label: 'All' },
];
const COLOR: Record<TrendKind, ColorName> = { km: 'blue', kmpl: 'green', score: 'indigo', events: 'red', idle: 'pink', spend: 'orange' };
const DAY_MS = 24 * 60 * 60 * 1000;
const dayFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });

function isKind(v: unknown): v is TrendKind {
  return typeof v === 'string' && v in TRENDS;
}

export default function TrendScreen() {
  const { kind: raw } = useLocalSearchParams<{ kind: string }>();
  const kind: TrendKind = isKind(raw) ? raw : 'km';
  const spec = TRENDS[kind];
  const theme = useTheme();
  const now = useNow(60_000);
  const allTrips = useCar((s) => s.snapshot?.trips);
  const filtered = useFilteredTrips();
  const tankL = useSettings((s) => s.tankL);
  const { fills, expenses } = useLogEntries();
  const [range, setRange] = useState<TrendRange>('month');
  const [back, setBack] = useState(0);

  // Distance follows the car (all trips); the driving trends follow the Personal/Business filter.
  const source = kind === 'km' ? allTrips : filtered;
  const input = useMemo(() => ({ trips: source ?? [], fills, expenses, tankL }), [source, fills, expenses, tankL]);
  const first = trendFirst(kind, input);
  const [from, to] = range === 'all' ? trendWindow('all', now, first) : shiftWindow(trendWindow(range, now, first), back);
  const bucket = bucketDays(range, from, to, kind);
  const points = useMemo(() => trendSeries(kind, input, from, to, bucket), [kind, input, from, to, bucket]);
  const total = trendTotal(kind, input, from, to);
  const [pf, pt] = shiftWindow([from, to], 1);
  const previous = range === 'all' ? null : trendTotal(kind, input, pf, pt);
  const canBack = range !== 'all' && first != null && from > first;
  const canForward = range !== 'all' && back > 0;

  const fmt = (v: number) => (kind === 'spend' ? formatPaise(Math.round(v * 100)) : `${v.toFixed(spec.decimals)}${spec.unit === '%' ? '%' : ''}`);
  const unitAfter = kind === 'spend' || spec.unit === '%' ? undefined : spec.unit;
  const days = Math.round((to - from) / DAY_MS);

  let change: { text: string; color: ColorName } | null = null;
  if (total != null && previous != null && previous !== 0) {
    const d = total - previous;
    const pct = Math.round((d / previous) * 100);
    const good = spec.better == null ? null : spec.better === 'higher' ? d > 0 : d < 0;
    change = {
      text: `${d >= 0 ? '+' : '−'}${Math.abs(pct)}% vs the ${days} days before`,
      color: good == null || pct === 0 ? 'secondaryLabel' : good ? 'green' : 'red',
    };
  }

  return (
    <>
      <Stack.Screen options={{ title: spec.title }} />
      <Screen>
        {first == null ? (
          <EmptyState title={`No ${spec.title.toLowerCase()} yet`} message={kind === 'spend' ? 'Log a fill-up or an expense to see it here.' : 'This fills in after your first trips.'} />
        ) : (
          <>
            <Segmented<TrendRange>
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
                {`${dayFmt.format(from)} – ${dayFmt.format(to - 1)}`}
              </AppText>
              <Step icon="chevron.right" label="Later" disabled={!canForward} onPress={() => setBack((b) => Math.max(0, b - 1))} />
            </View>

            <Card title={spec.title} trailing={bucket === 1 ? 'Daily' : bucket === 7 ? 'Weekly' : 'Monthly'} tint={COLOR[kind]}>
              <TrendChart points={points} bucketDays={bucket} kind={spec.chart} max={spec.max} color={theme[COLOR[kind]]} format={fmt} />
            </Card>

            <Card title={spec.chart === 'bar' ? 'Total' : 'Over this period'} tint={COLOR[kind]}>
              <Metric
                value={total != null ? (kind === 'spend' ? formatPaise(Math.round(total * 100)) : total.toFixed(spec.decimals)) : '—'}
                unit={total != null ? (spec.unit === '%' ? '%' : unitAfter) : undefined}
                kind={kind === 'kmpl' ? 'estimated' : undefined}
                caption={change?.text ?? (total == null ? 'Not enough driving to measure' : undefined)}
                captionColor={change?.color}
                size="small"
              />
            </Card>

            <AppText variant="footnote" color="secondaryLabel" style={styles.note}>
              {spec.caption}
            </AppText>
          </>
        )}
      </Screen>
    </>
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
  note: { paddingHorizontal: spacing.lg },
});
