/**
 * Geometry for the 270° dial gauges. Angles are degrees clockwise from 3 o'clock
 * (screen coordinates, y down), so the dial opens at the bottom like a car cluster.
 */
export const START_DEG = 135;
export const SWEEP_DEG = 270;

export interface Point {
  x: number;
  y: number;
}

/** Fraction of the range covered by `value`, clamped to 0–1. */
export function fractionOf(value: number, min: number, max: number): number {
  if (max <= min) return 0;
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

/** Where a dial starts and how far it turns, in degrees (see top of file). */
export interface DialFrame {
  start: number;
  sweep: number;
}

const DEFAULT_FRAME: DialFrame = { start: START_DEG, sweep: SWEEP_DEG };

/** Point on a circle of radius `r` around (cx, cy) at fraction `t` of the sweep. */
export function pointAt(c: number, r: number, t: number, frame: DialFrame = DEFAULT_FRAME, cy: number = c): Point {
  'worklet';
  const a = ((frame.start + frame.sweep * t) * Math.PI) / 180;
  return { x: c + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

/** SVG path for the arc between fractions `from` and `to` (0–1) of the sweep. */
export function arcPath(c: number, r: number, from: number, to: number, frame: DialFrame = DEFAULT_FRAME, cy: number = c): string {
  const a = pointAt(c, r, from, frame, cy);
  const b = pointAt(c, r, to, frame, cy);
  const large = frame.sweep * (to - from) > 180 ? 1 : 0;
  return `M${a.x.toFixed(2)},${a.y.toFixed(2)} A${r},${r} 0 ${large} 1 ${b.x.toFixed(2)},${b.y.toFixed(2)}`;
}

/** Length of the full sweep for a radius, for dash-based progress. */
export function sweepLength(r: number, frame: DialFrame = DEFAULT_FRAME): number {
  return (r * frame.sweep * Math.PI) / 180;
}

export interface Tick {
  t: number;
  major: boolean;
}

/** Ticks every `minor` units, with every `major` unit marked as major. */
export function ticks(min: number, max: number, minor: number, major: number): Tick[] {
  const out: Tick[] = [];
  const n = Math.round((max - min) / minor);
  for (let i = 0; i <= n; i++) {
    const v = min + i * minor;
    out.push({ t: fractionOf(v, min, max), major: Math.abs(v / major - Math.round(v / major)) < 1e-6 });
  }
  return out;
}
