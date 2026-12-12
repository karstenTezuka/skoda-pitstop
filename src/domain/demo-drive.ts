/**
 * A looping simulated drive for demo mode, so the live gauges have something to
 * show: pull away, shift up through a 6-speed manual, cruise, one hard pull to
 * the redline, then brake back to idle.
 */

import { KMH_PER_1000 } from './gear';

const IDLE_RPM = 820;

type Mode = 'idle' | 'gentle' | 'hard' | 'cruise' | 'brake';

/** Speed keyframes: reach `toKmh` over `ms` while driving in `mode`. */
const SEGMENTS: { ms: number; toKmh: number; mode: Mode }[] = [
  { ms: 3_000, toKmh: 0, mode: 'idle' },
  { ms: 9_000, toKmh: 55, mode: 'gentle' },
  { ms: 6_000, toKmh: 55, mode: 'cruise' },
  { ms: 9_000, toKmh: 100, mode: 'gentle' },
  { ms: 7_000, toKmh: 100, mode: 'cruise' },
  { ms: 5_000, toKmh: 60, mode: 'brake' },
  { ms: 4_000, toKmh: 125, mode: 'hard' },
  { ms: 6_000, toKmh: 125, mode: 'cruise' },
  { ms: 10_000, toKmh: 0, mode: 'brake' },
];

export const DEMO_DRIVE_LOOP_MS = SEGMENTS.reduce((sum, s) => sum + s.ms, 0);

export interface DemoDriveSample {
  speedKmh: number;
  rpm: number;
  engineLoadPct: number;
  gear: number;
}

/** Lowest rpm we'd sit at before shifting up, per driving style. */
const SHIFT_FLOOR: Record<Mode, number> = { idle: 0, gentle: 2_300, hard: 5_400, cruise: 1_700, brake: 1_300 };
const LOAD: Record<Mode, number> = { idle: 16, gentle: 58, hard: 92, cruise: 30, brake: 6 };

/** Revs we'd shift up at rather than hit the limiter. */
const SHIFT_CEILING = 6_300;

/** Highest gear that keeps the engine at or above the style's shift floor without over-revving. */
function pickGear(speedKmh: number, mode: Mode): number {
  const rpmIn = (g: number) => (speedKmh / KMH_PER_1000[g - 1]) * 1000;
  for (let g = KMH_PER_1000.length; g >= 1; g--) {
    if (rpmIn(g) >= SHIFT_FLOOR[mode] && rpmIn(g) <= SHIFT_CEILING) return g;
  }
  // Too fast for the floor in any gear: the lowest gear that isn't over-revving.
  for (let g = 1; g <= KMH_PER_1000.length; g++) {
    if (rpmIn(g) <= SHIFT_CEILING) return g;
  }
  return KMH_PER_1000.length;
}

/** Small deterministic wobble so the readout looks live rather than scripted. */
function wobble(ms: number, amp: number): number {
  return Math.sin(ms / 430) * amp * 0.6 + Math.sin(ms / 170) * amp * 0.4;
}

export function demoDriveSample(elapsedMs: number): DemoDriveSample {
  const loopMs = ((elapsedMs % DEMO_DRIVE_LOOP_MS) + DEMO_DRIVE_LOOP_MS) % DEMO_DRIVE_LOOP_MS;
  let t = loopMs;
  let fromKmh = 0;
  for (const seg of SEGMENTS) {
    if (t < seg.ms) {
      const p = t / seg.ms;
      // Ease in-out so accelerations and stops don't start or end abruptly.
      const eased = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      const speed = Math.max(0, fromKmh + (seg.toKmh - fromKmh) * eased + (seg.mode === 'cruise' ? wobble(loopMs, 1.5) : 0));
      if (speed < 1) {
        return { speedKmh: 0, rpm: Math.round(IDLE_RPM + wobble(loopMs, 25)), engineLoadPct: LOAD.idle, gear: 0 };
      }
      const gear = pickGear(speed, seg.mode);
      const rpm = Math.min(6_400, Math.max(IDLE_RPM + 150, (speed / KMH_PER_1000[gear - 1]) * 1000));
      return {
        speedKmh: Math.round(speed),
        rpm: Math.round(rpm + wobble(loopMs, 40)),
        engineLoadPct: Math.round(LOAD[seg.mode] + wobble(loopMs, 4)),
        gear,
      };
    }
    t -= seg.ms;
    fromKmh = seg.toKmh;
  }
  return { speedKmh: 0, rpm: IDLE_RPM, engineLoadPct: LOAD.idle, gear: 0 };
}
