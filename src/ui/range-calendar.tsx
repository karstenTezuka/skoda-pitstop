import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './text';
import { radius, spacing, useTheme } from './theme';

const DAY_MS = 24 * 60 * 60 * 1000;
const monthFmt = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });
const shortFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Monday-first grid of the month: leading nulls, then the start of each day. */
function monthGrid(year: number, month: number): (number | null)[] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= days; d++) cells.push(new Date(year, month, d).getTime());
  while (cells.length % 7) cells.push(null);
  return cells;
}

export interface DateRange {
  /** Start of the first day. */
  from: number;
  /** Start of the day after the last day (exclusive). */
  to: number;
}

interface Props {
  visible: boolean;
  initial: DateRange | null;
  /** Days that have trips get a dot, so they're easy to find. */
  tripDays: Set<number>;
  now: number;
  onCancel: () => void;
  onApply: (range: DateRange) => void;
}

/**
 * A simple month calendar to pick a date range: tap the first day, then the last.
 * Pure JS (no native date picker), so it works without rebuilding the app.
 */
export function RangeCalendar({ visible, initial, tripDays, now, onCancel, onApply }: Props) {
  const theme = useTheme();
  const today = startOfDay(now);
  const [cursor, setCursor] = useState(() => {
    const d = new Date(initial?.from ?? today);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [start, setStart] = useState<number | null>(initial?.from ?? null);
  const [end, setEnd] = useState<number | null>(initial ? initial.to - DAY_MS : null);

  const cells = useMemo(() => monthGrid(cursor.y, cursor.m), [cursor]);
  const canNext = new Date(cursor.y, cursor.m + 1, 1).getTime() <= today;

  function tap(day: number) {
    Haptics.selectionAsync();
    if (start == null || end != null) {
      setStart(day);
      setEnd(null);
    } else if (day < start) {
      setEnd(start);
      setStart(day);
    } else {
      setEnd(day);
    }
  }

  function shift(by: number) {
    setCursor(({ y, m }) => {
      const d = new Date(y, m + by, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  }

  const last = end ?? start;
  const summary =
    start == null ? 'Tap the first day' : end == null ? `${shortFmt.format(start)} – tap the last day` : `${shortFmt.format(start)} – ${shortFmt.format(end)}`;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onCancel}>
      <View style={[styles.sheet, { backgroundColor: theme.background }]}>
        <View style={styles.bar}>
          <Pressable accessibilityRole="button" hitSlop={12} onPress={onCancel}>
            <AppText variant="body" color="blue">
              Cancel
            </AppText>
          </Pressable>
          <AppText variant="headline">Date range</AppText>
          <Pressable
            accessibilityRole="button"
            hitSlop={12}
            disabled={start == null}
            onPress={() => start != null && last != null && onApply({ from: start, to: last + DAY_MS })}>
            <AppText variant="body" weight="600" color={start == null ? 'tertiaryLabel' : 'blue'}>
              Apply
            </AppText>
          </Pressable>
        </View>

        <AppText variant="subhead" color="secondaryLabel" align="center">
          {summary}
        </AppText>

        <View style={[styles.card, { backgroundColor: theme.card }]}>
          <View style={styles.monthRow}>
            <Pressable accessibilityRole="button" accessibilityLabel="Previous month" hitSlop={12} onPress={() => shift(-1)}>
              <AppText variant="title3" color="blue">
                ‹
              </AppText>
            </Pressable>
            <AppText variant="headline">{monthFmt.format(new Date(cursor.y, cursor.m, 1))}</AppText>
            <Pressable accessibilityRole="button" accessibilityLabel="Next month" hitSlop={12} disabled={!canNext} onPress={() => shift(1)}>
              <AppText variant="title3" color={canNext ? 'blue' : 'tertiaryLabel'}>
                ›
              </AppText>
            </Pressable>
          </View>
          <View style={styles.grid}>
            {WEEKDAYS.map((w, i) => (
              <View key={`w${i}`} style={styles.cell}>
                <AppText variant="caption" color="secondaryLabel">
                  {w}
                </AppText>
              </View>
            ))}
            {cells.map((day, i) => {
              if (day == null) return <View key={`e${i}`} style={styles.cell} />;
              const future = day > today;
              const isEdge = day === start || day === end;
              const inside = start != null && end != null && day > start && day < end;
              return (
                <Pressable
                  key={day}
                  disabled={future}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isEdge || inside }}
                  accessibilityLabel={shortFmt.format(day)}
                  onPress={() => tap(day)}
                  style={[
                    styles.cell,
                    inside && { backgroundColor: theme.fillTertiary },
                    isEdge && { backgroundColor: theme.blue, borderRadius: radius.pill },
                  ]}>
                  <AppText
                    variant="subhead"
                    weight={day === today ? '700' : '400'}
                    style={{ color: isEdge ? '#FFFFFF' : future ? theme.tertiaryLabel : theme.label }}>
                    {new Date(day).getDate()}
                  </AppText>
                  {tripDays.has(day) ? <View style={[styles.dot, { backgroundColor: isEdge ? '#FFFFFF' : theme.blue }]} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        <AppText variant="footnote" color="secondaryLabel" align="center">
          Dots mark days with trips. Tap one day twice for a single day.
        </AppText>

        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => onApply({ from: 0, to: today + DAY_MS })} style={styles.all}>
          <AppText variant="body" color="blue" align="center">
            Show all trips
          </AppText>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  card: {
    borderRadius: radius.tile,
    borderCurve: 'continuous',
    padding: spacing.md,
    gap: spacing.sm,
  },
  monthRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: `${100 / 7}%`,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  all: {
    paddingVertical: spacing.sm,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 2,
  },
});
