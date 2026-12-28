import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Icon, type IconName } from './icon';
import { AppText } from './text';
import { radius, SERIF, softOf, spacing, useTheme, type ColorName } from './theme';

/** Journal atoms: day header, timeline item, story card and the chip bar. */

/** A native choice menu: action sheet on iOS, a simple alert elsewhere. */
export function pick<T extends string>(title: string, options: { value: T; label: string }[], onPick: (v: T) => void) {
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      { title, options: [...options.map((o) => o.label), 'Cancel'], cancelButtonIndex: options.length },
      (i) => {
        if (i < options.length) onPick(options[i].value);
      }
    );
  } else {
    Alert.alert(title, undefined, [...options.map((o) => ({ text: o.label, onPress: () => onPick(o.value) })), { text: 'Cancel', style: 'cancel' as const }]);
  }
}

export function DayHeader({ title, summary }: { title: string; summary: string }) {
  return (
    <View style={styles.dayHeader} accessibilityRole="header">
      <AppText variant="title3" style={styles.serif}>
        {title}
      </AppText>
      {summary ? (
        <AppText variant="footnote" color="secondaryLabel" tabular>
          {summary}
        </AppText>
      ) : null}
    </View>
  );
}

export interface TimelineItemProps {
  icon: IconName;
  tone: ColorName;
  title: string;
  meta?: string;
  /** Right-aligned figure, e.g. the trip distance. */
  value?: string;
  /** Pill-style tag under the meta line, e.g. "Business". */
  tag?: string;
  last?: boolean;
  onPress?: () => void;
  accessibilityHint?: string;
}

export function TimelineItem({ icon, tone, title, meta, value, tag, last, onPress, accessibilityHint }: TimelineItemProps) {
  const theme = useTheme();
  const body = (
    <>
      <View style={styles.rail}>
        <View style={[styles.node, { backgroundColor: softOf(theme, tone) }]}>
          <Icon name={icon} size={16} tintColor={theme[tone]} weight="semibold" />
        </View>
        {!last ? <View style={[styles.line, { backgroundColor: theme.separator }]} /> : null}
      </View>
      <View style={[styles.itemCard, { backgroundColor: theme.card }]}>
        <View style={styles.itemText}>
          <AppText variant="callout" weight="600" numberOfLines={2}>
            {title}
          </AppText>
          {meta ? (
            <AppText variant="footnote" color="secondaryLabel" numberOfLines={2}>
              {meta}
            </AppText>
          ) : null}
          {tag ? (
            <View style={[styles.tag, { backgroundColor: softOf(theme, 'blue') }]}>
              <AppText variant="caption" weight="600" color="blue">
                {tag}
              </AppText>
            </View>
          ) : null}
        </View>
        {value ? (
          <AppText variant="headline" tabular style={styles.serif}>
            {value}
          </AppText>
        ) : null}
        {onPress ? <Icon name="chevron.right" size={12} tintColor={theme.tertiaryLabel} weight="semibold" /> : null}
      </View>
    </>
  );
  return (
    <Animated.View entering={FadeIn.duration(260)}>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint={accessibilityHint}
          onPress={() => {
            Haptics.selectionAsync();
            onPress();
          }}
          style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}>
          {body}
        </Pressable>
      ) : (
        <View style={styles.item}>{body}</View>
      )}
    </Animated.View>
  );
}

/** A highlighted fact set on a soft tinted card (longest trip, best economy, today so far). */
export function StoryCard({
  eyebrow,
  title,
  lines,
  tone = 'blue',
  onPress,
  children,
}: {
  eyebrow: string;
  title: string;
  lines?: string[];
  tone?: ColorName;
  onPress?: () => void;
  children?: ReactNode;
}) {
  const theme = useTheme();
  const content = (
    <>
      <AppText variant="caption" weight="700" style={{ color: theme[tone], letterSpacing: 0.6 }}>
        {eyebrow.toUpperCase()}
      </AppText>
      <AppText variant="title2" style={styles.serif}>
        {title}
      </AppText>
      {lines?.map((l) => (
        <AppText key={l} variant="subhead" color="secondaryLabel" tabular>
          {l}
        </AppText>
      ))}
      {children}
    </>
  );
  const style = [styles.story, { backgroundColor: softOf(theme, tone) }];
  if (!onPress) return <View style={style}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [style, pressed && { opacity: 0.7 }]}>
      {content}
    </Pressable>
  );
}

export interface ChipSpec {
  key: string;
  label: string;
  selected?: boolean;
  /** Draws a small chevron: the chip opens a menu rather than selecting. */
  menu?: boolean;
  onPress: () => void;
}

/** Single-row, horizontally scrolling chip bar. Used as a sticky header. */
export function ChipBar({ chips }: { chips: ChipSpec[] }) {
  const theme = useTheme();
  return (
    <View style={[styles.chipBar, { backgroundColor: theme.background }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {chips.map((c) => (
          <Pressable
            key={c.key}
            accessibilityRole={c.menu ? 'button' : 'radio'}
            accessibilityState={{ selected: !!c.selected }}
            onPress={() => {
              Haptics.selectionAsync();
              c.onPress();
            }}
            style={[
              styles.chip,
              c.selected ? { backgroundColor: theme.blue } : { backgroundColor: theme.card, borderColor: theme.separator, borderWidth: StyleSheet.hairlineWidth },
            ]}>
            <AppText variant="subhead" weight="600" style={{ color: c.selected ? theme.onAccent : theme.label }}>
              {c.label}
            </AppText>
            {c.menu ? <Icon name="chevron.down" size={10} tintColor={theme.secondaryLabel} weight="bold" style={styles.menuChevron} /> : null}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  serif: { fontFamily: SERIF },
  dayHeader: {
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
    gap: 2,
  },
  item: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  rail: {
    width: 34,
    alignItems: 'center',
  },
  node: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: {
    flex: 1,
    width: 2,
    marginVertical: 2,
    borderRadius: 1,
  },
  itemCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.tile,
    borderCurve: 'continuous',
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  itemText: {
    flex: 1,
    gap: 2,
  },
  tag: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 4,
  },
  story: {
    borderRadius: radius.card,
    borderCurve: 'continuous',
    padding: spacing.lg,
    gap: 4,
  },
  chipBar: {
    paddingVertical: spacing.sm,
  },
  chipRow: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
  },
  menuChevron: {
    marginLeft: 6,
  },
});
