import { router } from 'expo-router';
import { useMemo } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { costPerKmPaise, mergeEntries, summarizeCosts, type LogEntry } from '@/domain/costs';
import { formatDate, formatKm, formatMonth } from '@/domain/format';
import { aggregateKmPerL, fillsKmPerL } from '@/domain/fuel';
import { formatPaise } from '@/domain/money';
import { startOfMonth, summarizeTrips, tripsBetween } from '@/domain/trips';
import { useCar } from '@/hub/car-store';
import { useLogEntries, useNow } from '@/hub/hooks';
import { useLog } from '@/hub/log-store';
import { useSettings } from '@/hub/settings-store';
import { Card } from '@/ui/card';
import { EXPENSE_META } from '@/ui/expense-meta';
import { Row, Section } from '@/ui/list';
import { Metric } from '@/ui/metric';
import { Pill } from '@/ui/pill';
import { EmptyState, Grid, GridItem, Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { spacing } from '@/ui/theme';

export default function LogbookScreen() {
  const now = useNow(60_000);
  const { fills, expenses, includesSamples } = useLogEntries();
  const ownFills = useLog((s) => s.fills);
  const ownExpenses = useLog((s) => s.expenses);
  const remove = useLog((s) => s.remove);
  const trips = useCar((s) => s.snapshot?.trips);
  const tankL = useSettings((s) => s.tankL);

  const data = useMemo(() => {
    const monthStart = startOfMonth(now);
    const month = summarizeCosts(fills, expenses, monthStart, now + 1);
    const monthKm = trips ? summarizeTrips(tripsBetween(trips, monthStart, now + 1)).distanceKm : 0;
    const yearStart = new Date(new Date(now).getFullYear(), 0, 1).getTime();
    const year = summarizeCosts(fills, expenses, yearStart, now + 1);
    const groups = new Map<number, LogEntry[]>();
    for (const entry of mergeEntries(fills, expenses)) {
      const key = startOfMonth(entry.ts);
      const list = groups.get(key);
      if (list) list.push(entry);
      else groups.set(key, [entry]);
    }
    return {
      month,
      monthKm,
      perKm: costPerKmPaise(month.totalPaise, monthKm),
      year,
      kmPerL: fillsKmPerL(fills),
      // Until two full-tank fills are logged, the trips' fuel readings give an estimate.
      tripKmPerL: trips ? aggregateKmPerL(trips, tankL) : null,
      groups: [...groups.entries()],
    };
  }, [fills, expenses, trips, tankL, now]);

  const ownIds = useMemo(() => new Set([...ownFills, ...ownExpenses].map((e) => e.id)), [ownFills, ownExpenses]);

  function confirmDelete(entry: LogEntry) {
    if (!ownIds.has(entry.item.id)) {
      Alert.alert('Sample entry', 'Demo entries disappear when you turn off demo data in Garage.');
      return;
    }
    Alert.alert('Delete entry?', 'This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove(entry.item.id) },
    ]);
  }

  const { month, monthKm, perKm, year, kmPerL, tripKmPerL, groups } = data;
  const hasEntries = groups.length > 0;

  return (
    <Screen>
      {includesSamples ? <Pill label="Includes demo entries" color="purple" icon="sparkles" /> : null}

      {/* Cost cards only once something is logged; a wall of ₹0.00 says nothing. */}
      {hasEntries ? (
        <Card title={formatMonth(now)} icon="indianrupeesign.circle.fill" tint="orange" onPress={() => router.push('/trend/spend')} accessibilityLabel="Spending, open spending trend">
          <Metric value={formatPaise(month.totalPaise)} caption={`Fuel ${formatPaise(month.fuelPaise)} · other ${formatPaise(month.otherPaise)}`} />
          <View style={styles.row}>
            <Metric
              size="small"
              value={perKm != null ? `₹${(perKm / 100).toFixed(2)}` : '—'}
              unit="/km"
              caption={`Logged costs over ${formatKm(monthKm)} km`}
            />
          </View>
        </Card>
      ) : null}

      <Grid>
        <GridItem>
          <Card title="Economy" icon="leaf.fill" tint="green" onPress={() => router.push('/trend/kmpl')} accessibilityLabel="Economy, open economy trend">
            {kmPerL != null || tripKmPerL == null ? (
              <Metric size="small" value={kmPerL ? kmPerL.toFixed(1) : '—'} unit="km/l" caption="Tank-to-tank" />
            ) : (
              <Metric size="small" value={tripKmPerL.toFixed(1)} unit="km/l" kind="estimated" caption="From trips until 2 full fills" />
            )}
          </Card>
        </GridItem>
        {hasEntries ? (
          <GridItem>
            <Card title="This year" icon="calendar" tint="blue">
              <Metric size="small" value={formatPaise(year.totalPaise)} caption="Total running cost" />
            </Card>
          </GridItem>
        ) : null}
      </Grid>

      {groups.length === 0 ? (
        <EmptyState title="Nothing logged yet" message="Tap + to add a fill-up or an expense like a toll or service." />
      ) : (
        groups.map(([monthTs, entries]) => (
          <Section key={monthTs} header={formatMonth(monthTs)}>
            {entries.map((entry) =>
              entry.type === 'fuel' ? (
                <Row
                  key={entry.item.id}
                  icon="fuelpump.fill"
                  iconBackground="orange"
                  title={`Fuel · ${entry.item.litres.toFixed(1)} L`}
                  subtitle={[
                    formatDate(entry.ts),
                    entry.item.station,
                    entry.item.full ? 'Full tank' : 'Partial',
                    `${formatKm(entry.item.odometerKm)} km`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  value={formatPaise(entry.item.amountPaise)}
                  onLongPress={() => confirmDelete(entry)}
                />
              ) : (
                <Row
                  key={entry.item.id}
                  icon={EXPENSE_META[entry.item.category].icon}
                  iconBackground={EXPENSE_META[entry.item.category].color}
                  title={EXPENSE_META[entry.item.category].label}
                  subtitle={[formatDate(entry.ts), entry.item.note].filter(Boolean).join(' · ')}
                  value={formatPaise(entry.item.amountPaise)}
                  onLongPress={() => confirmDelete(entry)}
                />
              )
            )}
          </Section>
        ))
      )}

      <Section>
        <Row icon="plus.circle.fill" title="Add fill-up" onPress={() => router.push({ pathname: '/add-entry', params: { type: 'fuel' } })} />
        <Row icon="plus.circle.fill" title="Add expense" onPress={() => router.push({ pathname: '/add-entry', params: { type: 'expense' } })} />
      </Section>
      <AppText variant="footnote" color="secondaryLabel" align="center" style={styles.hint}>
        Touch and hold an entry to delete it.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.xl,
  },
  hint: {
    marginTop: -spacing.sm,
  },
});
