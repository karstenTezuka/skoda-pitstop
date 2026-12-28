import * as Haptics from 'expo-haptics';
import { Icon, type IconName } from '@/ui/icon';
import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './text';
import { radius, softOf, spacing, useTheme, type ColorName } from './theme';

/** iOS inset-grouped section: optional header + footer around rounded rows. */
export function Section({ header, footer, children }: { header?: string; footer?: string; children: ReactNode }) {
  const theme = useTheme();
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.section}>
      {header ? (
        <AppText variant="footnote" color="secondaryLabel" style={styles.header}>
          {header.toUpperCase()}
        </AppText>
      ) : null}
      <View style={[styles.group, { backgroundColor: theme.card }]}>
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 ? <View style={[styles.separator, { backgroundColor: theme.separator }]} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
      {footer ? (
        <AppText variant="footnote" color="secondaryLabel" style={styles.footer}>
          {footer}
        </AppText>
      ) : null}
    </View>
  );
}

export interface RowProps {
  icon?: IconName;
  /** Settings-style filled square behind the icon. */
  iconBackground?: ColorName;
  title: string;
  subtitle?: string;
  value?: string;
  valueColor?: ColorName;
  accessory?: ReactNode;
  chevron?: boolean;
  destructive?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
}

export function Row({
  icon,
  iconBackground,
  title,
  subtitle,
  value,
  valueColor = 'secondaryLabel',
  accessory,
  chevron,
  destructive,
  onPress,
  onLongPress,
}: RowProps) {
  const theme = useTheme();
  const content = (
    <>
      {icon ? (
        iconBackground ? (
          <View style={[styles.iconTile, { backgroundColor: softOf(theme, iconBackground) }]}>
            <Icon name={icon} size={17} tintColor={theme[iconBackground]} weight="medium" />
          </View>
        ) : (
          <Icon name={icon} size={20} tintColor={theme.blue} />
        )
      ) : null}
      <View style={styles.text}>
        <AppText variant="body" color={destructive ? 'red' : 'label'} numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="footnote" color="secondaryLabel" numberOfLines={2}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {value ? (
        <AppText variant="body" color={valueColor} tabular numberOfLines={1}>
          {value}
        </AppText>
      ) : null}
      {accessory}
      {chevron ? <Icon name="chevron.right" size={13} tintColor={theme.tertiaryLabel} weight="semibold" /> : null}
    </>
  );
  if (!onPress && !onLongPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={
        onPress &&
        (() => {
          Haptics.selectionAsync();
          onPress();
        })
      }
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.fill }]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 6,
  },
  header: {
    paddingHorizontal: spacing.lg,
  },
  footer: {
    paddingHorizontal: spacing.lg,
  },
  group: {
    borderRadius: radius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 60,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
  },
  iconTile: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: 1,
  },
});
