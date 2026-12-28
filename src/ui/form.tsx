import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Switch, TextInput, View, type TextInputProps } from 'react-native';

import { AppText } from './text';
import { radius, spacing, useTheme } from './theme';

export interface FieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  suffix?: string;
}

/** Settings-style row: label on the left, right-aligned input. */
export function Field({ label, suffix, ...input }: FieldProps) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <AppText variant="body" style={styles.label}>
        {label}
      </AppText>
      <TextInput
        {...input}
        accessibilityLabel={label}
        placeholderTextColor={theme.tertiaryLabel}
        style={[styles.input, { color: theme.label }]}
      />
      {suffix ? (
        <AppText variant="body" color="secondaryLabel">
          {suffix}
        </AppText>
      ) : null}
    </View>
  );
}

export function SwitchField({ label, value, onValueChange }: { label: string; value: boolean; onValueChange: (v: boolean) => void }) {
  return (
    <View style={styles.switchRow}>
      <AppText variant="body" style={styles.switchLabel}>
        {label}
      </AppText>
      <Switch value={value} onValueChange={onValueChange} accessibilityLabel={label} />
    </View>
  );
}

export interface SegmentedProps<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Segmented control. The selected option is filled with the accent so it reads at a glance in light and dark mode. */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  const theme = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: theme.fillTertiary }]} accessibilityRole="tablist">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => {
              if (!selected) Haptics.selectionAsync();
              onChange(o.value);
            }}
            style={[styles.segment, selected && { backgroundColor: theme.blue }]}>
            <AppText variant="subhead" weight={selected ? '700' : '500'} align="center" style={{ color: selected ? theme.onAccent : theme.secondaryLabel }}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export interface ChipsProps<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Wrapping single-select chips (e.g. expense categories). */
export function Chips<T extends string>({ options, value, onChange }: ChipsProps<T>) {
  const theme = useTheme();
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => {
              Haptics.selectionAsync();
              onChange(o.value);
            }}
            style={[styles.chip, { backgroundColor: selected ? theme.blue : theme.card }]}>
            <AppText variant="subhead" weight="500" style={{ color: selected ? theme.onAccent : theme.label }}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    // Match the Field row's effective height (input has 12pt vertical padding).
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
  },
  label: {
    flexShrink: 0,
  },
  switchLabel: {
    flex: 1,
  },
  input: {
    flex: 1,
    fontSize: 17,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
    paddingVertical: 12,
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: radius.control,
    borderCurve: 'continuous',
    padding: 2,
  },
  segment: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderCurve: 'continuous',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
});
