import * as Haptics from 'expo-haptics';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { formatKm } from '@/domain/format';

import { AppText } from './text';
import { radius, spacing, useTheme } from './theme';

export interface DayOption {
  dayTs: number;
  distanceKm: number;
}

const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });
const dayNum = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });

/**
 * A row of the days that have trips, newest first, plus "All". Picking a day narrows the Trips tab
 * (list and every summary card) to that one date; picking All, or the same day again, clears it.
 */
export function DayStrip({ days, value, onChange }: { days: DayOption[]; value: number | null; onChange: (day: number | null) => void }) {
  const theme = useTheme();
  const pick = (d: number | null) => {
    Haptics.selectionAsync();
    onChange(d === value ? null : d);
  };
  const pill = (key: string, selected: boolean, top: string, bottom: string, onPress: () => void, label: string) => (
    <Pressable
      key={key}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.pill, { backgroundColor: selected ? theme.blue : theme.card }]}>
      <AppText variant="caption" weight="600" style={{ color: selected ? '#FFFFFF' : theme.secondaryLabel }}>
        {top}
      </AppText>
      <AppText variant="subhead" weight="600" style={{ color: selected ? '#FFFFFF' : theme.label }}>
        {bottom}
      </AppText>
    </Pressable>
  );
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {pill('all', value == null, 'All', '30 days', () => pick(null), 'All days, last 30')}
        {days.map((d) =>
          pill(
            String(d.dayTs),
            d.dayTs === value,
            `${weekday.format(d.dayTs)} ${dayNum.format(d.dayTs)}`,
            `${formatKm(d.distanceKm, 0)} km`,
            () => pick(d.dayTs),
            `${dayNum.format(d.dayTs)}, ${formatKm(d.distanceKm, 0)} km`
          )
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.tile,
    borderCurve: 'continuous',
    alignItems: 'center',
    minWidth: 78,
  },
});
