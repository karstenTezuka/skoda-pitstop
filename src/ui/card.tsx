import * as Haptics from 'expo-haptics';
import { Icon, type IconName } from '@/ui/icon';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from './text';
import { radius, spacing, useTheme, type ColorName } from './theme';

export interface CardProps {
  /** Health-app style header: tinted icon + title, optional trailing text. */
  title?: string;
  icon?: IconName;
  tint?: ColorName;
  trailing?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

export function Card({ title, icon, tint = 'blue', trailing, onPress, accessibilityLabel, style, children }: CardProps) {
  const theme = useTheme();
  const header = title ? (
    <View style={styles.header}>
      {icon ? <Icon name={icon} size={15} tintColor={theme[tint]} weight="semibold" /> : null}
      <AppText variant="subhead" weight="600" color={tint} style={styles.title} numberOfLines={1}>
        {title}
      </AppText>
      {trailing ? (
        <AppText variant="footnote" color="secondaryLabel" tabular>
          {trailing}
        </AppText>
      ) : null}
      {onPress ? <Icon name="chevron.right" size={12} tintColor={theme.tertiaryLabel} weight="semibold" /> : null}
    </View>
  ) : null;

  const body = (
    <>
      {header}
      {children}
    </>
  );

  if (!onPress) {
    return <View style={[styles.card, { backgroundColor: theme.card }, style]}>{body}</View>;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [styles.card, { backgroundColor: theme.card, opacity: pressed ? 0.7 : 1 }, style]}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    borderCurve: 'continuous',
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    flex: 1,
  },
});
