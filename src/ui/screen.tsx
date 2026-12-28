import * as Haptics from 'expo-haptics';
import { cloneElement, isValidElement, useEffect, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from './text';
import { spacing, useTheme } from './theme';

export interface ScreenProps {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Indices of children that stick to the top while scrolling. */
  stickyHeaderIndices?: number[];
}

/** How long a pull may wait for `refreshing` to turn on before the spinner gives up. */
const PULL_GRACE_MS = 400;

/**
 * Standard scrolling screen: grouped background, automatic insets so the
 * native large title and Liquid Glass tab bar sit correctly, pull-to-refresh.
 *
 * The spinner only shows for a refresh the user pulled for. Background syncs
 * also set `refreshing`, and starting iOS's refresh control programmatically
 * under a transparent large-title header can leave the spinner stuck.
 */
export function Screen({ children, refreshing = false, onRefresh, stickyHeaderIndices }: ScreenProps) {
  const theme = useTheme();
  const [pulled, setPulled] = useState(false);

  // Drop the pull once the refresh has finished (or never started, e.g. nothing to sync).
  useEffect(() => {
    if (!pulled || refreshing) return;
    const t = setTimeout(() => setPulled(false), PULL_GRACE_MS);
    return () => clearTimeout(t);
  }, [pulled, refreshing]);

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentInsetAdjustmentBehavior="automatic"
      stickyHeaderIndices={stickyHeaderIndices}
      contentContainerStyle={styles.content}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={pulled && refreshing}
            onRefresh={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setPulled(true);
              onRefresh();
            }}
          />
        ) : undefined
      }>
      {children}
    </ScrollView>
  );
}

/** Two equal columns of tiles. */
export function Grid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

export function GridItem({ children }: { children: ReactNode }) {
  // Make the single child (a Card) fill the column's stretched height so
  // two tiles in a row match heights.
  const child =
    isValidElement<{ style?: StyleProp<ViewStyle> }>(children) &&
    cloneElement(children, { style: [styles.gridChild, children.props.style] });
  return <View style={styles.gridItem}>{child || children}</View>;
}

export function EmptyState({ title, message, action }: { title: string; message: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={styles.empty}>
      <AppText variant="title3" align="center">
        {title}
      </AppText>
      <AppText variant="subhead" color="secondaryLabel" align="center">
        {message}
      </AppText>
      {action ? (
        <Pressable accessibilityRole="button" onPress={action.onPress} style={styles.emptyAction} hitSlop={8}>
          <AppText variant="headline" color="blue" align="center">
            {action.label}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl * 2,
    gap: spacing.lg,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'stretch',
    gap: spacing.md,
  },
  gridItem: {
    // Just under half width so exactly two tiles sit per row (the gap takes the rest),
    // and the remaining items wrap to the next row → a 2×2 grid.
    flexBasis: '47%',
    flexGrow: 1,
  },
  gridChild: {
    flex: 1,
  },
  empty: {
    paddingVertical: spacing.xxl * 2,
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  emptyAction: {
    marginTop: spacing.md,
  },
});
