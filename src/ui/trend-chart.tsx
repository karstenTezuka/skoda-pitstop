/**
 * One chart for every trend: bars for totals, a line for rates. Grid lines, date labels and a
 * tap-to-read marker. Plain SVG; no chart library.
 */
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import type { TrendPoint } from '@/domain/trends';

import { AppText } from './text';
import { spacing, useTheme } from './theme';

const HEIGHT = 190;
const PAD = { top: 12, right: 8, bottom: 22, left: 40 };
const dayFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const monthFmt = new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit' });

/** A round top for the axis: 0–37 becomes 0–40, 0–1280 becomes 0–1500. */
function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 1.5 ? 1.5 : n <= 2 ? 2 : n <= 3 ? 3 : n <= 4 ? 4 : n <= 5 ? 5 : n <= 8 ? 8 : 10) * p;
}

function short(v: number): string {
  if (v >= 100_000) return `${Math.round(v / 1000)}k`;
  if (v >= 10_000) return `${(v / 1000).toFixed(0)}k`;
  if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

export function TrendChart({
  points,
  bucketDays,
  kind,
  max,
  color,
  format,
}: {
  points: TrendPoint[];
  bucketDays: number;
  kind: 'bar' | 'line';
  max?: number;
  color: string;
  format: (v: number) => string;
}) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const values = points.map((p) => p.value).filter((v): v is number => v != null);
  const top = max ?? niceMax(Math.max(0, ...values) * 1.05);
  const plotW = Math.max(1, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const slot = plotW / Math.max(1, points.length);
  const cx = (i: number) => PAD.left + slot * (i + 0.5);
  const y = (v: number) => PAD.top + (1 - Math.min(v, top) / top) * plotH;
  const label = (ts: number) => (bucketDays >= 30 ? monthFmt : dayFmt).format(ts);

  // Days with no driving have no value; the line joins the days that do.
  let path = '';
  points.forEach((p, i) => {
    if (p.value == null) return;
    path += `${path ? 'L' : 'M'}${cx(i).toFixed(1)},${y(p.value).toFixed(1)} `;
  });
  const tickEvery = Math.max(1, Math.ceil(points.length / 4));
  const sel = picked != null ? points[picked] : null;

  function pick(locationX: number) {
    if (!points.length) return;
    const i = Math.max(0, Math.min(points.length - 1, Math.floor((locationX - PAD.left) / slot)));
    if (i !== picked) Haptics.selectionAsync();
    setPicked(i);
  }

  const latest = [...points].reverse().find((p) => p.value != null && (kind === 'line' || p.value > 0));
  const shown = sel ?? latest ?? null;
  const span = (ts: number) =>
    bucketDays === 1 ? dayFmt.format(ts) : `${dayFmt.format(ts)} – ${dayFmt.format(ts + (bucketDays - 1) * 24 * 3_600_000)}`;

  return (
    <View>
      <View style={styles.readout}>
        <AppText variant="title2" tabular>
          {shown?.value != null ? format(shown.value) : '—'}
        </AppText>
        <AppText variant="footnote" color="secondaryLabel" style={styles.flex} numberOfLines={1}>
          {shown ? span(shown.ts) : ''}
          {sel ? '' : ' · tap to read'}
        </AppText>
      </View>
      <Pressable
        accessibilityRole="image"
        accessibilityLabel={points
          .filter((p) => p.value != null)
          .slice(-8)
          .map((p) => `${label(p.ts)} ${format(p.value as number)}`)
          .join(', ')}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        onPressIn={(e) => pick(e.nativeEvent.locationX)}>
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            {[0, 0.5, 1].map((g) => (
              <Line key={g} x1={PAD.left} x2={width - PAD.right} y1={y(top * g)} y2={y(top * g)} stroke={theme.separator} strokeWidth={g === 0 ? 1 : 0.5} />
            ))}
            {[0, 0.5, 1].map((g) => (
              <SvgText key={`l${g}`} x={PAD.left - 6} y={y(top * g) + 4} fontSize={11} fill={theme.secondaryLabel} textAnchor="end">
                {short(top * g)}
              </SvgText>
            ))}
            {points.map((p, i) =>
              i % tickEvery === 0 ? (
                <SvgText key={`t${p.ts}`} x={cx(i)} y={HEIGHT - 6} fontSize={11} fill={theme.secondaryLabel} textAnchor="middle">
                  {label(p.ts)}
                </SvgText>
              ) : null
            )}
            {kind === 'bar'
              ? points.map((p, i) =>
                  p.value ? (
                    <Rect
                      key={p.ts}
                      x={cx(i) - Math.min(14, slot * 0.32)}
                      y={y(p.value)}
                      width={Math.min(28, slot * 0.64)}
                      height={Math.max(2, y(0) - y(p.value))}
                      rx={3}
                      fill={color}
                      opacity={picked == null || picked === i ? 1 : 0.45}
                    />
                  ) : null
                )
              : null}
            {kind === 'line' && path ? <Path d={path} stroke={color} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
            {kind === 'line'
              ? points.map((p, i) => (p.value != null && points.length <= 40 ? <Circle key={`c${p.ts}`} cx={cx(i)} cy={y(p.value)} r={3} fill={color} /> : null))
              : null}
            {sel ? (
              <>
                <Line x1={cx(picked!)} x2={cx(picked!)} y1={PAD.top} y2={y(0)} stroke={theme.label} strokeOpacity={0.3} strokeWidth={1} />
                {kind === 'line' && sel.value != null ? <Circle cx={cx(picked!)} cy={y(sel.value)} r={5} fill={color} stroke={theme.card} strokeWidth={2} /> : null}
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
  flex: { flex: 1 },
  readout: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, marginBottom: spacing.sm },
});
