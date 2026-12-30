/**
 * Fuel level line chart (0–100 %), with grid lines, date labels, fill-up markers and a tap-to-read
 * marker. Plain SVG; no chart library.
 */
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import type { FuelPoint } from '@/domain/fuel-history';

import { AppText } from './text';
import { spacing, useTheme } from './theme';

const HEIGHT = 200;
const PAD = { top: 12, right: 8, bottom: 22, left: 34 };
const dayFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const timeFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function FuelChart({
  points,
  from,
  to,
  refuels,
  showTime,
  color,
}: {
  points: FuelPoint[];
  from: number;
  to: number;
  refuels: FuelPoint[];
  /** Show the reading's time as well as its date (short ranges). */
  showTime: boolean;
  color: string;
}) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const plotW = Math.max(1, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const span = Math.max(1, to - from);
  const x = (ts: number) => PAD.left + ((ts - from) / span) * plotW;
  const y = (pct: number) => PAD.top + (1 - pct / 100) * plotH;

  // A step line: fuel holds steady between readings, then moves.
  const line = points
    .map((p, i) => (i === 0 ? `M${x(p.ts).toFixed(1)},${y(p.pct).toFixed(1)}` : `H${x(p.ts).toFixed(1)} V${y(p.pct).toFixed(1)}`))
    .join(' ');
  const last = points[points.length - 1];
  const area = points.length > 1 ? `${line} V${y(0)} H${x(points[0].ts).toFixed(1)} Z` : '';
  const ticks = [0, 1, 2, 3].map((k) => from + (span * k) / 3);
  const sel = picked != null ? points[picked] : null;

  function pick(locationX: number) {
    if (!points.length) return;
    let best = 0;
    for (let k = 1; k < points.length; k++) if (Math.abs(x(points[k].ts) - locationX) < Math.abs(x(points[best].ts) - locationX)) best = k;
    if (best !== picked) Haptics.selectionAsync();
    setPicked(best);
  }

  return (
    <View>
      <View style={styles.readout}>
        <AppText variant="title2" tabular>
          {sel ? `${Math.round(sel.pct)}%` : last ? `${Math.round(last.pct)}%` : '—'}
        </AppText>
        <AppText variant="footnote" color="secondaryLabel">
          {sel ? (showTime ? timeFmt : dayFmt).format(sel.ts) : 'Tap the chart to read a day'}
        </AppText>
      </View>
      <Pressable
        accessibilityRole="image"
        accessibilityLabel={`Fuel level chart, ${points.length} points, from ${dayFmt.format(from)} to ${dayFmt.format(to)}`}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        onPressIn={(e) => pick(e.nativeEvent.locationX)}
        onPress={(e) => pick(e.nativeEvent.locationX)}>
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            <Defs>
              <LinearGradient id="fuelFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0.28} />
                <Stop offset="1" stopColor={color} stopOpacity={0.02} />
              </LinearGradient>
            </Defs>
            {[0, 25, 50, 75, 100].map((g) => (
              <Line key={g} x1={PAD.left} x2={width - PAD.right} y1={y(g)} y2={y(g)} stroke={theme.separator} strokeWidth={g % 50 === 0 ? 1 : 0.5} />
            ))}
            {[0, 50, 100].map((g) => (
              <SvgText key={`l${g}`} x={PAD.left - 6} y={y(g) + 4} fontSize={11} fill={theme.secondaryLabel} textAnchor="end">
                {`${g}%`}
              </SvgText>
            ))}
            {ticks.map((t, k) => (
              <SvgText
                key={`t${k}`}
                x={x(t)}
                y={HEIGHT - 6}
                fontSize={11}
                fill={theme.secondaryLabel}
                textAnchor={k === 0 ? 'start' : k === ticks.length - 1 ? 'end' : 'middle'}>
                {dayFmt.format(t)}
              </SvgText>
            ))}
            {area ? <Path d={area} fill="url(#fuelFill)" /> : null}
            {points.length > 1 ? <Path d={line} stroke={color} strokeWidth={2.5} fill="none" strokeLinejoin="round" /> : null}
            {points.length <= 40
              ? points.map((p) => <Circle key={p.ts} cx={x(p.ts)} cy={y(p.pct)} r={2.5} fill={color} />)
              : null}
            {refuels
              .filter((r) => r.ts >= from && r.ts <= to)
              .map((r) => (
                <Circle key={`r${r.ts}`} cx={x(r.ts)} cy={y(r.pct)} r={5} fill={theme.card} stroke={theme.green} strokeWidth={2} />
              ))}
            {sel ? (
              <>
                <Line x1={x(sel.ts)} x2={x(sel.ts)} y1={PAD.top} y2={y(0)} stroke={theme.label} strokeOpacity={0.35} strokeWidth={1} />
                <Circle cx={x(sel.ts)} cy={y(sel.pct)} r={5} fill={color} stroke={theme.card} strokeWidth={2} />
              </>
            ) : null}
          </Svg>
        ) : (
          <View style={{ height: HEIGHT }} />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  readout: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, marginBottom: spacing.sm },
});
