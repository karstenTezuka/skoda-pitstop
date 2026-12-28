/**
 * Date-range picker for Trips: roomy pills in a tidy grid (three on top, two below),
 * so every choice is visible and easy to tap. The selected pill is filled with the accent.
 */
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from './icon';
import { AppText } from './text';
import { radius, spacing, useTheme } from './theme';

export interface RangePill<T extends string> {
  value: T;
  label: string;
  /** Show a calendar mark (for the custom range). */
  calendar?: boolean;
}

export function RangePills<T extends string>({
  options,
  value,
  onChange,
}: {
  options: RangePill<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.grid} accessibilityRole="tablist">
      {options.map((o) => {
        const selected = o.value === value;
        const tint = selected ? theme.onAccent : theme.label;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={o.label}
            onPress={() => {
              Haptics.selectionAsync();
              onChange(o.value);
            }}
            style={({ pressed }) => [
              styles.pill,
              selected
                ? { backgroundColor: theme.blue, borderColor: theme.blue }
                : { backgroundColor: theme.card, borderColor: theme.separator },
              pressed && { opacity: 0.7 },
            ]}>
            {o.calendar ? <Icon name="calendar" size={15} tintColor={tint} /> : null}
            <AppText variant="subhead" weight={selected ? '700' : '500'} numberOfLines={1} style={{ color: tint }}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  pill: {
    flexGrow: 1,
    flexBasis: '30%',
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
