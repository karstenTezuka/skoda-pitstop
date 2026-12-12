/**
 * Gear estimate from speed ÷ rpm. The cloud doesn't report the gear, but the
 * ratio is fixed per gear, so the closest one gives it away. Needs the car's
 * ratios (see vehicleInfo().gearRatios); without them there is no estimate.
 */
import { RATIOS_1_0_TSI_6MT } from './vehicle';

/** km/h per 1,000 rpm in each gear of the 1.0 TSI 6-speed manual (the demo car). */
export const KMH_PER_1000: readonly number[] = RATIOS_1_0_TSI_6MT;

/** How far a ratio may sit from a gear's before we call it "between gears" (clutch in, coasting). */
const TOLERANCE = 0.12;
const IDLE_MAX_RPM = 1_100;

export type GearEstimate = number | 'N' | null;

/**
 * 1–n when the ratio matches a gear, 'N' when stationary at idle,
 * null when it can't be told (clutch in, coasting, missing data, unknown ratios).
 */
export function estimateGear(speedKmh: number | null, rpm: number | null, ratios: readonly number[] | null = KMH_PER_1000): GearEstimate {
  if (!ratios || ratios.length === 0) return null;
  if (speedKmh == null || rpm == null) return null;
  if (speedKmh < 2) return rpm > 0 && rpm <= IDLE_MAX_RPM ? 'N' : null;
  if (rpm < 500) return null;
  const ratio = speedKmh / (rpm / 1000);
  let best = 0;
  let bestErr = Infinity;
  ratios.forEach((r, i) => {
    const err = Math.abs(ratio - r) / r;
    if (err < bestErr) {
      bestErr = err;
      best = i + 1;
    }
  });
  return bestErr <= TOLERANCE ? best : null;
}
