import { Icon, type IconName } from '@/ui/icon';
import { memo, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Line, Path, Polygon, RadialGradient, Stop } from 'react-native-svg';

import type { GearEstimate } from '@/domain/gear';
import { COOLANT_HOT_C, FUEL_LOW_PCT, type LampId, type WarningLamp } from '@/domain/warnings';

import { arcPath, fractionOf, pointAt, sweepLength, ticks, type DialFrame } from './gauge-geometry';
import { textVariants as T } from './text';
import { radius, spacing } from './theme';

/** Dial range like VW's own petrol tachometers: 0–8 ×1000. The red band starts at the car's redline. */
export const RPM_MAX = 8000;
/** Default red band when the car's redline isn't known (petrol TSI). */
const DEFAULT_REDLINE_RPM = 6000;
/** The amber band starts this far below the redline. */
const WARN_BAND_RPM = 500;
/** Coolant scale C–H; normal running sits mid-scale around 90 °C. */
const COOLANT_MIN_C = 40;
const COOLANT_MAX_C = 120;

/** 0 rpm at 6 o'clock, sweeping clockwise up the left side to 7,000 at 3 o'clock. */
const FRAME: DialFrame = { start: 90, sweep: 270 };

/**
 * The cluster always uses the dark instrument palette (like a real dash),
 * whatever the system appearance.
 */
const C = {
  card: '#0B0B0C',
  border: 'rgba(255,255,255,0.09)',
  white: '#FFFFFF',
  label: 'rgba(235,235,245,0.6)',
  faint: 'rgba(235,235,245,0.3)',
  hairline: 'rgba(255,255,255,0.32)',
  off: 'rgba(235,235,245,0.18)',
  track: 'rgba(255,255,255,0.16)',
  separator: 'rgba(255,255,255,0.08)',
  green: '#30D158',
  orange: '#FF9F0A',
  red: '#FF453A',
};

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);
const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Reanimated can drive a TextInput's `text` natively, which TextInputProps doesn't declare. */
type LiveTextProps = TextInputProps & { text?: string };

export interface DrivingNowCardProps {
  speedKmh: number | null;
  rpm: number | null;
  engineLoadPct: number | null;
  coolantC: number | null;
  fuelPct: number | null;
  rangeKm: number | null;
  /** False while parked; the header then reads "Parked · last reading". Defaults to true. */
  engineOn?: boolean;
  /** Estimated from speed ÷ rpm; the car doesn't report it. */
  gear: GearEstimate;
  /** Where the red band starts; defaults to 6,000. */
  redlineRpm?: number;
  lamps: WarningLamp[];
  /** Time and distance since engine-on; distance is null when the start wasn't seen. */
  driveElapsedMs: number | null;
  driveKm: number | null;
  odometerKm: number | null;
  batteryV: number | null;
  /** e.g. "just now". */
  age: string;
  onExpand?: () => void;
  onCollapse?: () => void;
  /** How long each reading glides to the next; match the feed's update interval. */
  smoothingMs?: number;
}

export function DrivingNowCard(props: DrivingNowCardProps) {
  const { onExpand, onCollapse, age } = props;
  const [width, setWidth] = useState(0);
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        {props.engineOn === false ? null : <LiveDot />}
        <Text style={[styles.title, props.engineOn === false && styles.titleParked]}>
          {props.engineOn === false ? 'Parked · last reading' : 'Driving now'}
        </Text>
        <Text style={styles.age}>{age}</Text>
        {onExpand || onCollapse ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={onExpand ? 'Expand gauges' : 'Close'}
            hitSlop={12}
            onPress={onExpand ?? onCollapse}>
            <Icon
              name={onExpand ? 'arrow.up.left.and.arrow.down.right' : 'arrow.down.right.and.arrow.up.left'}
              size={15}
              weight="semibold"
              tintColor={C.label}
            />
          </Pressable>
        ) : null}
      </View>
      <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>
        {width > 0 ? (
          <Cluster
            width={width}
            speedKmh={props.speedKmh}
            rpm={props.rpm}
            engineLoadPct={props.engineLoadPct}
            gear={props.gear}
            redlineRpm={props.redlineRpm ?? DEFAULT_REDLINE_RPM}
            smoothingMs={props.smoothingMs}
          />
        ) : null}
      </View>
      <LampStrip lamps={props.lamps} />
      <View style={styles.separator} />
      <View style={styles.meters}>
        <LinearMeter
          label="Coolant"
          value={props.coolantC != null ? String(Math.round(props.coolantC)) : '—'}
          unit="°C"
          fraction={props.coolantC != null ? fractionOf(props.coolantC, COOLANT_MIN_C, COOLANT_MAX_C) : null}
          red={[fractionOf(COOLANT_HOT_C, COOLANT_MIN_C, COOLANT_MAX_C), 1]}
          ends={['C', 'H']}
        />
        <LinearMeter
          label="Range"
          value={props.rangeKm != null ? String(Math.round(props.rangeKm)) : '—'}
          unit="km"
          fraction={props.fuelPct != null ? props.fuelPct / 100 : null}
          red={[0, FUEL_LOW_PCT / 100]}
          ends={['E', 'F']}
        />
      </View>
      <View style={styles.separator} />
      <View style={styles.stats}>
        <Stat label="Drive" value={props.driveElapsedMs != null ? formatElapsed(props.driveElapsedMs) : '—'} />
        <Stat label="Trip" value={props.driveKm != null ? props.driveKm.toFixed(1) : '—'} unit="km" />
        <Stat label="Odo" value={props.odometerKm != null ? Math.round(props.odometerKm).toLocaleString('en-IN') : '—'} unit="km" />
        <Stat label="Battery" value={props.batteryV != null ? props.batteryV.toFixed(1) : '—'} unit="V" />
      </View>
    </View>
  );
}

const LAMP_ICON: Record<LampId, IconName> = {
  engine: 'engine.combustion.fill',
  battery: 'minus.plus.batteryblock.fill',
  coolant: 'thermometer.high',
  fuel: 'fuelpump.fill',
};

/** Dash warning lamps: dim when off, lit amber/red with a glow when on. */
function LampStrip({ lamps }: { lamps: WarningLamp[] }) {
  const lit = lamps.filter((l) => l.on);
  return (
    <View
      style={styles.lamps}
      accessible
      accessibilityLabel={lit.length ? `Warnings: ${lit.map((l) => l.label).join(', ')}` : 'No warning lights'}>
      {lamps.map((l) => {
        const color = l.severity === 'critical' ? C.red : C.orange;
        return (
          <View key={l.id} style={[styles.lamp, l.on && { shadowColor: color, shadowOpacity: 0.9 }]}>
            <Icon name={LAMP_ICON[l.id]} size={16} weight="semibold" tintColor={l.on ? color : C.off} />
          </View>
        );
      })}
      <Text style={[styles.lampText, lit.length > 0 && { color: lit.some((l) => l.severity === 'critical') ? C.red : C.orange }]} numberOfLines={1}>
        {lit.length ? lit.map((l) => l.label).join(' · ') : 'No warnings'}
      </Text>
    </View>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <View style={styles.flex} accessible accessibilityLabel={`${label} ${value} ${unit ?? ''}`}>
      <Text style={styles.readoutLabel}>{label.toUpperCase()}</Text>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
        {unit ? <Text style={styles.statUnit}> {unit}</Text> : null}
      </Text>
    </View>
  );
}

/** "m:ss" under an hour, then "h:mm". */
function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

/** Green status dot with a slow breathing halo. */
function LiveDot() {
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1, false);
  }, [pulse]);
  const halo = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 1.4 }],
  }));
  return (
    <View style={styles.dotBox}>
      <Animated.View style={[styles.dot, styles.dotHalo, halo]} />
      <View style={styles.dot} />
    </View>
  );
}

interface ClusterProps {
  width: number;
  speedKmh: number | null;
  rpm: number | null;
  engineLoadPct: number | null;
  gear: GearEstimate;
  redlineRpm: number;
  smoothingMs?: number;
}

const Cluster = memo(function Cluster({ width: w, speedKmh, rpm, engineLoadPct, gear, redlineRpm, smoothingMs = 1000 }: ClusterProps) {
  const R = Math.round(w * 0.37);
  const cx = Math.round(w * 0.47);
  const cy = Math.round(w * 0.05) + R;
  const height = cy + R + Math.round(w * 0.03);

  // Static artwork: only rebuilt when the card is resized.
  const art = useMemo(() => {
    const warnT = (redlineRpm - WARN_BAND_RPM) / RPM_MAX;
    const redT = redlineRpm / RPM_MAX;
    const arc = (r: number, from: number, to: number) => arcPath(cx, r, from, to, FRAME, cy);
    const tickLines = ticks(0, RPM_MAX, 250, 1000).map((tk, i) => {
      const red = tk.t >= redT - 1e-6;
      const a = pointAt(cx, R * 0.93, tk.t, FRAME, cy);
      const b = pointAt(cx, R * (tk.major ? 0.8 : 0.87), tk.t, FRAME, cy);
      return (
        <Line
          key={i}
          x1={a.x}
          y1={a.y}
          x2={b.x}
          y2={b.y}
          stroke={red ? C.red : tk.major ? C.white : C.faint}
          strokeOpacity={red && !tk.major ? 0.7 : 1}
          strokeWidth={tk.major ? 3 : 1.2}
          strokeLinecap="round"
        />
      );
    });
    const numbers = Array.from({ length: RPM_MAX / 1000 + 1 }, (_, n) => {
      const p = pointAt(cx, R * 0.66, (n * 1000) / RPM_MAX, FRAME, cy);
      return { n, x: p.x, y: p.y, red: n * 1000 >= redlineRpm };
    });
    return {
      warnT,
      redT,
      band: arc(R * 0.865, redT, 1),
      outer: arc(R, 0, warnT),
      warn: arc(R, warnT, redT),
      red: arc(R, redT, 1),
      progress: arc(R * 0.955, 0, 1),
      progressLen: sweepLength(R * 0.955, FRAME),
      tickLines,
      numbers,
    };
  }, [cx, cy, R, redlineRpm]);

  // Shared values animate on the UI thread, so the needle stays smooth even while JS is busy.
  const rpmT = useSharedValue(rpm != null ? fractionOf(rpm, 0, RPM_MAX) : 0);
  const rpmV = useSharedValue(rpm ?? 0);
  const speedV = useSharedValue(speedKmh ?? 0);
  useEffect(() => {
    const cfg = { duration: smoothingMs, easing: Easing.linear };
    rpmT.value = withTiming(rpm != null ? fractionOf(rpm, 0, RPM_MAX) : 0, cfg);
    rpmV.value = withTiming(rpm ?? 0, cfg);
    speedV.value = withTiming(speedKmh ?? 0, cfg);
  }, [rpm, speedKmh, smoothingMs, rpmT, rpmV, speedV]);

  const needleStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${FRAME.sweep * rpmT.value}deg` }] }));
  // Capture only the number: a worklet closing over `art` would copy its React elements to the UI thread.
  const progressLen = art.progressLen;
  const progressProps = useAnimatedProps(() => ({ strokeDashoffset: progressLen * (1 - rpmT.value) }));
  const speedProps = useAnimatedProps<LiveTextProps>(() => {
    const text = speedKmh == null ? '—' : String(Math.round(speedV.value));
    return { text, defaultValue: text };
  });
  const rpmProps = useAnimatedProps<LiveTextProps>(() => {
    if (rpm == null) return { text: '—', defaultValue: '—' };
    // No thousands separator: "2350" always fits the column, "2,350" got clipped to "2,35".
    const text = String(Math.round(rpmV.value / 10) * 10);
    return { text, defaultValue: text };
  });

  const speedSize = Math.round(w * 0.17);
  // Sized so "100 %" and "8000" fit side by side in the space right of the dial.
  const readoutSize = Math.round(w * 0.068);
  const numberSize = Math.round(w * 0.058);
  const label = [
    speedKmh != null ? `Speed ${Math.round(speedKmh)} km/h` : 'Speed unavailable',
    rpm != null ? `engine ${Math.round(rpm)} rpm` : null,
    engineLoadPct != null ? `load ${Math.round(engineLoadPct)} percent` : null,
    gear != null ? `gear ${gear === 'N' ? 'neutral' : gear}, estimated` : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View style={{ width: w, height }} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Svg width={w} height={height}>
        <Defs>
          <RadialGradient id="cluster-disc" cx={cx} cy={cy} r={R * 0.5} gradientUnits="userSpaceOnUse">
            <Stop offset={0} stopColor="#1C1C1F" />
            <Stop offset={1} stopColor="#0E0E10" />
          </RadialGradient>
        </Defs>
        <Path d={art.band} stroke={C.red} strokeOpacity={0.11} strokeWidth={R * 0.27} fill="none" />
        <Path d={art.outer} stroke={C.hairline} strokeWidth={1} fill="none" />
        <Path d={art.warn} stroke={C.orange} strokeWidth={2.5} fill="none" />
        <Path d={art.red} stroke={C.red} strokeOpacity={0.14} strokeWidth={10} fill="none" />
        <Path d={art.red} stroke={C.red} strokeOpacity={0.3} strokeWidth={5.5} fill="none" />
        <Path d={art.red} stroke={C.red} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        <AnimatedPath
          d={art.progress}
          stroke={C.white}
          strokeOpacity={0.3}
          strokeWidth={4}
          strokeDasharray={`${art.progressLen} ${art.progressLen}`}
          animatedProps={progressProps}
          fill="none"
        />
        {art.tickLines}
        <Circle cx={cx} cy={cy} r={R * 0.5} fill="url(#cluster-disc)" stroke={C.white} strokeOpacity={0.07} />
      </Svg>

      {art.numbers.map((n) => (
        <Text
          key={n.n}
          style={[
            styles.dialNumber,
            {
              left: n.x - numberSize,
              top: n.y - numberSize * 0.65,
              width: numberSize * 2,
              fontSize: numberSize,
              lineHeight: numberSize * 1.3,
              color: n.red ? C.red : C.white,
            },
          ]}>
          {n.n}
        </Text>
      ))}
      <Text style={[styles.unitTag, { left: cx + R + 2, top: cy + 6 }]}>×1000</Text>

      <Animated.View pointerEvents="none" style={[styles.abs, { left: cx - R, top: cy - R, width: 2 * R, height: 2 * R }, needleStyle]}>
        <Needle r={R} />
      </Animated.View>

      <View pointerEvents="none" style={[styles.abs, styles.center, { left: cx - R * 0.5, top: cy - R * 0.5, width: R, height: R }]}>
        <View style={styles.gear}>
          <Text style={[styles.gearValue, gear == null && { color: C.faint }]}>{gear ?? '–'}</Text>
          <Text style={styles.gearEst}>est.</Text>
        </View>
        <AnimatedTextInput
          editable={false}
          animatedProps={speedProps}
          defaultValue={speedKmh != null ? String(Math.round(speedKmh)) : '—'}
          style={[styles.speed, { fontSize: speedSize, lineHeight: speedSize * 1.1, width: R }]}
        />
        <Text style={styles.speedUnit}>km/h</Text>
      </View>

      <View pointerEvents="none" style={[styles.abs, styles.readouts, { left: cx + R * 0.3, top: cy + R * 0.52, right: 0 }]}>
        <View>
          <Text style={styles.readoutLabel}>LOAD</Text>
          <Text style={[styles.readoutValue, { fontSize: readoutSize, lineHeight: readoutSize * 1.25 }]}>
            {engineLoadPct != null ? Math.round(engineLoadPct) : '—'}
            <Text style={styles.readoutUnit}> %</Text>
          </Text>
        </View>
        <View style={styles.readoutDivider} />
        <View style={styles.flex}>
          <Text style={styles.readoutLabel}>RPM</Text>
          <AnimatedTextInput
            editable={false}
            animatedProps={rpmProps}
            defaultValue={rpm != null ? String(Math.round(rpm)) : '—'}
            style={[styles.readoutValue, styles.readoutInput, { fontSize: readoutSize, lineHeight: readoutSize * 1.25 }]}
          />
        </View>
      </View>
    </View>
  );
});

/** Tapered red needle with a soft glow, drawn pointing at 0 rpm (straight down). */
function Needle({ r }: { r: number }) {
  const x = r;
  const y0 = r + r * 0.56;
  const y1 = r + r * 0.92;
  const shape = (inner: number, outer: number) =>
    `${x - inner},${y0} ${x + inner},${y0} ${x + outer},${y1} ${x - outer},${y1}`;
  return (
    <Svg width={2 * r} height={2 * r}>
      <Polygon points={shape(3, 6.5)} fill={C.red} fillOpacity={0.18} />
      <Polygon points={shape(2, 4.5)} fill={C.red} fillOpacity={0.3} />
      <Polygon points={shape(1, 2.4)} fill={C.red} />
      <Circle cx={x} cy={y1} r={2.4} fill={C.red} />
    </Svg>
  );
}

interface LinearMeterProps {
  label: string;
  value: string;
  unit: string;
  /** 0–1, or null when unknown. */
  fraction: number | null;
  /** Red zone as [from, to] fractions. */
  red: [number, number];
  ends: [string, string];
}

/** Thin horizontal gauge with a marker, like the secondary dials on a cluster. */
function LinearMeter({ label, value, unit, fraction, red, ends }: LinearMeterProps) {
  const [w, setW] = useState(0);
  const p = useSharedValue(fraction ?? 0);
  useEffect(() => {
    p.value = withTiming(fraction ?? 0, { duration: 700, easing: Easing.out(Easing.cubic) });
  }, [fraction, p]);
  const fill = useAnimatedStyle(() => ({ width: p.value * w }));
  const marker = useAnimatedStyle(() => ({ transform: [{ translateX: p.value * w - 1 }] }));
  const redAtStart = red[0] === 0;

  return (
    <View style={styles.flex} accessible accessibilityLabel={`${label} ${value} ${unit}`}>
      <View style={styles.meterHead}>
        <Text style={styles.readoutLabel}>{label.toUpperCase()}</Text>
        <Text style={styles.meterValue}>
          {value}
          <Text style={styles.readoutUnit}> {unit}</Text>
        </Text>
      </View>
      <View style={styles.meterTrackBox} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        <View style={styles.meterTrack} />
        <View style={[styles.meterTick, { left: w * 0.5 }]} />
        {fraction != null ? <Animated.View style={[styles.meterFill, fill]} /> : null}
        <View style={[styles.meterRed, { left: red[0] * w, width: (red[1] - red[0]) * w }]} />
        {fraction != null ? <Animated.View style={[styles.meterMarker, marker]} /> : null}
      </View>
      <View style={styles.meterEnds}>
        <Text style={[styles.meterEnd, redAtStart && styles.redText]}>{ends[0]}</Text>
        <Text style={[styles.meterEnd, !redAtStart && styles.redText]}>{ends[1]}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.card,
    borderColor: C.border,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: radius.card,
    borderCurve: 'continuous',
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    ...T.subhead,
    flex: 1,
    color: C.green,
    fontWeight: '600',
  },
  titleParked: {
    color: '#8E8E93',
  },
  age: {
    ...T.footnote,
    color: C.label,
    fontVariant: ['tabular-nums'],
    marginRight: spacing.sm,
  },
  dotBox: {
    width: 10,
    height: 10,
  },
  dot: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: C.green,
  },
  dotHalo: {
    opacity: 0.5,
  },
  abs: {
    position: 'absolute',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialNumber: {
    ...T.metricSmall,
    position: 'absolute',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  unitTag: {
    ...T.caption2,
    position: 'absolute',
    color: C.label,
    fontWeight: '600',
  },
  speed: {
    ...T.metric,
    color: C.white,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    padding: 0,
  },
  speedUnit: {
    ...T.subhead,
    color: C.label,
    fontWeight: '600',
  },
  readouts: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  readoutLabel: {
    ...T.caption2,
    color: C.label,
    fontWeight: '600',
    letterSpacing: 1.6,
  },
  readoutValue: {
    ...T.metricSmall,
    color: C.white,
    fontVariant: ['tabular-nums'],
  },
  readoutInput: {
    padding: 0,
  },
  readoutUnit: {
    ...T.subhead,
    color: C.label,
    fontWeight: '600',
  },
  gear: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 1,
    borderRadius: 7,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: C.hairline,
  },
  gearValue: {
    ...T.metricSmall,
    fontSize: 15,
    lineHeight: 19,
    color: C.white,
  },
  gearEst: {
    ...T.caption2,
    color: C.label,
  },
  lamps: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  lamp: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 8,
    shadowOpacity: 0,
  },
  lampText: {
    ...T.footnote,
    flex: 1,
    textAlign: 'right',
    color: C.label,
  },
  stats: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  statValue: {
    ...T.metricSmall,
    fontSize: 17,
    lineHeight: 22,
    color: C.white,
    fontVariant: ['tabular-nums'],
  },
  statUnit: {
    ...T.caption,
    color: C.label,
    fontWeight: '600',
  },
  readoutDivider: {
    width: StyleSheet.hairlineWidth * 2,
    alignSelf: 'stretch',
    backgroundColor: C.separator,
  },
  separator: {
    height: StyleSheet.hairlineWidth * 2,
    backgroundColor: C.separator,
  },
  meters: {
    flexDirection: 'row',
    gap: spacing.xl,
  },
  meterHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  meterValue: {
    ...T.metricSmall,
    fontSize: 17,
    lineHeight: 22,
    color: C.white,
    fontVariant: ['tabular-nums'],
  },
  meterTrackBox: {
    height: 14,
    justifyContent: 'center',
    marginTop: spacing.xs,
  },
  meterTrack: {
    height: 2,
    borderRadius: 1,
    backgroundColor: C.track,
  },
  meterFill: {
    position: 'absolute',
    left: 0,
    height: 2,
    borderRadius: 1,
    backgroundColor: C.white,
  },
  meterRed: {
    position: 'absolute',
    height: 2,
    backgroundColor: C.red,
  },
  meterTick: {
    position: 'absolute',
    width: 1,
    height: 8,
    backgroundColor: C.faint,
  },
  meterMarker: {
    position: 'absolute',
    left: 0,
    width: 2,
    height: 14,
    borderRadius: 1,
    backgroundColor: C.white,
  },
  meterEnds: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  meterEnd: {
    ...T.caption2,
    color: C.label,
    fontWeight: '600',
  },
  redText: {
    color: C.red,
  },
  flex: {
    flex: 1,
  },
});
