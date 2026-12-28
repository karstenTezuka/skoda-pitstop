import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { formatDate } from '@/domain/format';
import { plausibleFuelPrice as plausiblePrice } from '@/domain/fuel';
import { formatPaise, rupeesToPaise } from '@/domain/money';
import { useCar } from '@/hub/car-store';
import { useLog } from '@/hub/log-store';
import { useSettings } from '@/hub/settings-store';
import type { Expense } from '@/model/types';
import { EXPENSE_CATEGORIES, EXPENSE_META } from '@/ui/expense-meta';
import { Chips, Field, Segmented, SwitchField } from '@/ui/form';
import { Section } from '@/ui/list';
import { AppText } from '@/ui/text';
import { spacing, useTheme } from '@/ui/theme';

type EntryType = 'fuel' | 'expense';
type ExpenseCategory = Expense['category'];

const DAY = 24 * 60 * 60 * 1000;

/** Parses user-typed numbers, accepting "1,234.5". Returns null when not a positive number. */
function parsePositive(text: string): number | null {
  const n = Number(text.replace(/,/g, '').trim());
  return Number.isFinite(n) && n > 0 ? n : null;
}

export default function AddEntryScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ type?: EntryType; litres?: string; odometer?: string; ts?: string }>();
  const telemetryOdo = useCar((s) => s.snapshot?.telemetry.odometerKm ?? null);
  const pricePaise = useSettings((s) => s.fuelPricePaise);
  const updateSettings = useSettings((s) => s.update);
  const addFill = useLog((s) => s.addFill);
  const addExpense = useLog((s) => s.addExpense);
  const fills = useLog((s) => s.fills);

  const presetTs = params.ts ? Number(params.ts) : null;
  const [type, setType] = useState<EntryType>(params.type === 'expense' ? 'expense' : 'fuel');
  const [when, setWhen] = useState<number>(() => presetTs ?? Date.now());
  const [amount, setAmount] = useState('');
  const [litres, setLitres] = useState(params.litres ?? '');
  const [odometer, setOdometer] = useState(params.odometer || (telemetryOdo != null ? String(telemetryOdo) : ''));
  const [full, setFull] = useState(true);
  const [station, setStation] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('toll');
  const [note, setNote] = useState('');

  const amountN = parsePositive(amount);
  const litresN = parsePositive(litres);
  const odometerN = parsePositive(odometer);
  const valid = type === 'fuel' ? amountN != null && litresN != null && odometerN != null : amountN != null;
  const perLitre = amountN != null && litresN != null ? rupeesToPaise(amountN / litresN) : null;

  function save() {
    if (!valid || amountN == null) return;
    if (type === 'fuel' && litresN != null && odometerN != null) {
      // An odometer below an earlier fill-up's would break the tank-to-tank km/l.
      const earlier = fills.filter((f) => f.ts < when).reduce((max, f) => Math.max(max, f.odometerKm), 0);
      if (odometerN < earlier) {
        Alert.alert('Check the odometer', `An earlier fill-up was logged at ${earlier.toLocaleString('en-IN')} km, higher than this one.`, [
          { text: 'Edit', style: 'cancel' },
          { text: 'Save anyway', onPress: () => confirmPrice(amountN, litresN, odometerN) },
        ]);
        return;
      }
      confirmPrice(amountN, litresN, odometerN);
      return;
    }
    addExpense({ ts: when, category, amountPaise: rupeesToPaise(amountN), note: note.trim() || undefined });
    done();
  }

  function confirmPrice(amountRs: number, l: number, odo: number) {
    const price = rupeesToPaise(amountRs / l);
    if (!plausiblePrice(price)) {
      Alert.alert('Check the numbers', `That works out to ${formatPaise(price)} per litre, which looks unusual.`, [
        { text: 'Edit', style: 'cancel' },
        { text: 'Save anyway', onPress: () => commitFuel(amountRs, l, odo) },
      ]);
      return;
    }
    commitFuel(amountRs, l, odo);
  }

  function commitFuel(amountRs: number, l: number, odo: number) {
    addFill({
      ts: when,
      litres: l,
      amountPaise: rupeesToPaise(amountRs),
      odometerKm: Math.round(odo),
      full,
      station: station.trim() || undefined,
    });
    // The latest pump price drives trip-cost estimates; a typo'd one saved anyway shouldn't.
    const price = rupeesToPaise(amountRs / l);
    if (plausiblePrice(price)) updateSettings({ fuelPricePaise: price });
    done();
  }

  function done() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  }

  const dateOptions = [
    ...(presetTs != null ? [{ value: String(presetTs), label: formatDate(presetTs) }] : []),
    { value: 'today', label: 'Today' },
    { value: 'yesterday', label: 'Yesterday' },
  ];
  const dateValue = presetTs != null && when === presetTs ? String(presetTs) : startOfDayLabel(when);

  return (
    <>
      <Stack.Screen
        options={{
          title: type === 'fuel' ? 'Fill-up' : 'Expense',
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
        <Segmented
          options={[
            { value: 'fuel', label: 'Fuel' },
            { value: 'expense', label: 'Expense' },
          ]}
          value={type}
          onChange={setType}
        />

        {type === 'fuel' ? (
          <>
            <Section
              footer={
                perLitre != null
                  ? plausiblePrice(perLitre)
                    ? `${formatPaise(perLitre)} per litre. This becomes your fuel price for cost estimates.`
                    : `${formatPaise(perLitre)} per litre looks unusual; your fuel price stays ${formatPaise(pricePaise)}/L.`
                  : `Current price ${formatPaise(pricePaise)}/L.`
              }>
              <Field label="Amount" suffix="₹" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" autoFocus={!params.litres} />
              <Field label="Litres" suffix="L" value={litres} onChangeText={setLitres} keyboardType="decimal-pad" placeholder="0.0" />
              <Field label="Odometer" suffix="km" value={odometer} onChangeText={setOdometer} keyboardType="number-pad" placeholder="0" />
            </Section>
            <Section footer="Mark a full tank so Skoda Pitstop can measure your real km/l between fill-ups.">
              <SwitchField label="Filled to full" value={full} onValueChange={setFull} />
              <Field label="Station" value={station} onChangeText={setStation} placeholder="Optional" keyboardType="default" />
            </Section>
          </>
        ) : (
          <>
            <Chips
              options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: EXPENSE_META[c].label }))}
              value={category}
              onChange={setCategory}
            />
            <Section>
              <Field label="Amount" suffix="₹" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" autoFocus />
              <Field label="Note" value={note} onChangeText={setNote} placeholder="Optional" keyboardType="default" />
            </Section>
          </>
        )}

        <View style={styles.dateBlock}>
          <AppText variant="footnote" color="secondaryLabel" style={styles.dateLabel}>
            DATE
          </AppText>
          <Chips
            options={dateOptions}
            value={dateValue}
            onChange={(v) => setWhen(v === 'today' ? Date.now() : v === 'yesterday' ? Date.now() - DAY : Number(v))}
          />
        </View>
      </ScrollView>
    </>
  );
}

function startOfDayLabel(ts: number): string {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((today.getTime() - d.getTime()) / DAY);
  return diff === 0 ? 'today' : diff === 1 ? 'yesterday' : String(ts);
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    gap: spacing.xl,
    paddingBottom: spacing.xxl * 2,
  },
  dateBlock: {
    gap: spacing.sm,
  },
  dateLabel: {
    paddingHorizontal: spacing.lg,
  },
});
