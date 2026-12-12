import { Icon, type IconName } from '@/ui/icon';
import { StyleSheet, View } from 'react-native';

import { AppText } from './text';
import { radius, useTheme, type ColorName } from './theme';

/** Small tinted capsule for status ("Parked", "Demo data", score). */
export function Pill({ label, color = 'gray', icon }: { label: string; color?: ColorName; icon?: IconName }) {
  const theme = useTheme();
  const tint = theme[color];
  return (
    <View style={[styles.pill, { backgroundColor: withAlpha(tint, 0.16) }]}>
      {icon ? <Icon name={icon} size={11} tintColor={tint} weight="bold" /> : null}
      <AppText variant="caption" weight="600" style={{ color: tint }}>
        {label}
      </AppText>
    </View>
  );
}

/** "#RRGGBB" + alpha → rgba(). Other formats are returned unchanged. */
export function withAlpha(hex: string, alpha: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
});
