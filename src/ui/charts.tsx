import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AppText } from './text';
import { useTheme } from './theme';

export interface RingGaugeProps {
  /** 0–1 */
  progress: number;
  color: string;
  size?: number;
  strokeWidth?: number;
  children?: ReactNode;
}

/** Activity-ring style gauge with content centred inside. */
export function RingGauge({ progress, color, size = 112, strokeWidth = 12, children }: RingGaugeProps) {
  const theme = useTheme();
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.min(1, Math.max(0, progress));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={theme.fillTertiary} strokeWidth={strokeWidth} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - p)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
    </View>
  );
}

export interface SparklineProps {
  values: number[];
  color: string;
  width?: number;
  height?: number;
}

export function Sparkline({ values, color, width = 120, height = 32 }: SparklineProps) {
  if (values.length < 2) return <View style={{ width, height }} />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = width / (values.length - 1);
  const d = values
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(1)},${(height - 2 - ((v - min) / span) * (height - 4)).toFixed(1)}`)
    .join(' ');
  return (
    <Svg width={width} height={height}>
      <Path d={d} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}

export interface BarChartProps {
  data: { label: string; value: number; highlight?: boolean }[];
  color: string;
  height?: number;
  /** Makes each bar a tap target. */
  onSelect?: (index: number) => void;
  /** When given, each bar shows its value above it, and screen readers hear them all. */
  formatValue?: (value: number) => string;
}

/** Simple vertical bars with labels underneath (e.g. km per day). */
export function BarChart({ data, color, height = 72, formatValue, onSelect }: BarChartProps) {
  const theme = useTheme();
  const max = Math.max(1, ...data.map((d) => d.value));
  const label = formatValue ? data.map((d) => `${d.label} ${formatValue(d.value)}`).join(', ') : undefined;
  return (
    <View style={styles.bars} accessible={!!label} accessibilityRole="image" accessibilityLabel={label}>
      {data.map((d, i) => (
        <Pressable
          key={i}
          disabled={!onSelect}
          accessibilityRole={onSelect ? 'button' : undefined}
          accessibilityLabel={onSelect ? `${d.label}${formatValue ? ` ${formatValue(d.value)}` : ''}` : undefined}
          onPress={() => onSelect?.(i)}
          style={styles.barCol}>
          {formatValue ? (
            <AppText variant="caption2" color={d.highlight ? 'label' : 'secondaryLabel'} align="center" numberOfLines={1}>
              {formatValue(d.value)}
            </AppText>
          ) : null}
          <View style={[styles.barTrack, { height }]}>
            <View
              style={[
                styles.bar,
                {
                  height: Math.max(d.value > 0 ? 4 : 0, (d.value / max) * height),
                  backgroundColor: d.highlight ? color : theme.fill,
                },
              ]}
            />
          </View>
          <AppText variant="caption2" color={d.highlight ? 'label' : 'secondaryLabel'} align="center">
            {d.label}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

export interface PairedBarChartProps {
  data: { label: string; current: number; previous: number }[];
  color: string;
  height?: number;
}

/** Two bars per column: this period in colour, the previous one in grey behind it. */
export function PairedBarChart({ data, color, height = 72 }: PairedBarChartProps) {
  const theme = useTheme();
  const max = Math.max(1, ...data.flatMap((d) => [d.current, d.previous]));
  const h = (v: number) => Math.max(v > 0 ? 4 : 0, (v / max) * height);
  return (
    <View style={styles.bars} accessibilityRole="image">
      {data.map((d, i) => (
        <View key={i} style={styles.barCol}>
          <View style={[styles.barTrack, styles.pair, { height }]}>
            <View style={[styles.bar, styles.half, { height: h(d.previous), backgroundColor: theme.fill }]} />
            <View style={[styles.bar, styles.half, { height: h(d.current), backgroundColor: color }]} />
          </View>
          <AppText variant="caption2" color="secondaryLabel" align="center">
            {d.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  bars: {
    flexDirection: 'row',
    gap: 6,
  },
  barCol: {
    flex: 1,
    gap: 4,
  },
  barTrack: {
    justifyContent: 'flex-end',
  },
  bar: {
    borderRadius: 4,
    borderCurve: 'continuous',
  },
  pair: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
  },
  half: {
    flex: 1,
  },
});
