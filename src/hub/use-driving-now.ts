import { formatAge } from '@/domain/format';
import { estimateGear, type GearEstimate } from '@/domain/gear';
import { vehicleInfo } from '@/domain/vehicle';
import { warningLamps, type WarningLamp } from '@/domain/warnings';

import type { Telemetry } from '@/model/types';

import { useCar } from './car-store';
import { useFuel, useNow, useTelemetry } from './hooks';

/**
 * The gear the car itself reports (eSIM cars), used over the speed ÷ rpm estimate while moving.
 * Only trusted as 1–7 while the car is moving; standing still, it may mean P/N.
 */
function reportedGear(t: Telemetry): GearEstimate {
  const g = t.cabin?.gear;
  if (g == null || !Number.isInteger(g) || g < 1 || g > 7) return null;
  return (t.speedKmh ?? 0) > 3 ? g : null;
}

export interface DrivingNowData {
  /** False while parked: the card then shows the last reading, not "Driving now". */
  engineOn: boolean;
  speedKmh: number | null;
  rpm: number | null;
  engineLoadPct: number | null;
  coolantC: number | null;
  fuelPct: number | null;
  rangeKm: number | null;
  gear: GearEstimate;
  /** Where this car's tachometer turns red. */
  redlineRpm: number;
  lamps: WarningLamp[];
  driveElapsedMs: number | null;
  driveKm: number | null;
  odometerKm: number | null;
  batteryV: number | null;
  age: string;
}

/** Everything the Driving now cluster shows, from the freshest feed. Ticks each second for the drive timer. */
export function useDrivingNow(): DrivingNowData | null {
  const telemetry = useTelemetry();
  const fuel = useFuel();
  const drive = useCar((s) => s.drive);
  const profile = useCar((s) => s.snapshot?.profile);
  const now = useNow(1000);
  if (!telemetry) return null;

  const vehicle = vehicleInfo(profile);
  const fuelPct = fuel?.pct ?? telemetry.fuelPct;
  const odo = telemetry.odometerKm;
  return {
    engineOn: telemetry.engineOn,
    speedKmh: telemetry.speedKmh,
    rpm: telemetry.rpm,
    engineLoadPct: telemetry.engineLoadPct,
    coolantC: telemetry.coolantC,
    fuelPct,
    rangeKm: fuel?.rangeKm ?? null,
    gear: telemetry.engineOn ? reportedGear(telemetry) ?? estimateGear(telemetry.speedKmh, telemetry.rpm, vehicle.gearRatios) : null,
    redlineRpm: vehicle.redlineRpm,
    lamps: warningLamps({ ...telemetry, fuelPct }),
    driveElapsedMs: drive ? Math.max(0, now - drive.startedTs) : null,
    driveKm: drive && drive.startOdometerKm != null && odo != null ? Math.max(0, odo - drive.startOdometerKm) : null,
    odometerKm: odo,
    batteryV: telemetry.batteryV,
    age: formatAge(Math.min(telemetry.ts, now), now),
  };
}
