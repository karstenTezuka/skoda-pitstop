import { requireOptionalNativeModule } from 'expo-modules-core';

/** Live data shown on the drive Live Activity. All optional; unknowns hide their row. */
export interface DriveState {
  speedKmh?: number | null;
  rpm?: number | null;
  fuelPct?: number | null;
  rangeKm?: number | null;
  odometerKm?: number | null;
  /** Epoch ms the drive (engine-on) started; the widget shows elapsed time from this. */
  startedTs: number;
  /** Distance so far, km (from odometer delta or GPS). */
  distanceKm?: number | null;
  /** Short place label, e.g. "Driving from Home". */
  title?: string | null;
}

interface DriveActivityNativeModule {
  isSupported(): boolean;
  isRunning(): boolean;
  start(state: DriveState): Promise<string | null>;
  update(state: DriveState): Promise<void>;
  end(state: DriveState): Promise<void>;
}

const native = requireOptionalNativeModule<DriveActivityNativeModule>('DriveActivityModule');

/** True when ActivityKit Live Activities are available and enabled (iOS 16.1+, user opted in). */
export function isSupported(): boolean {
  return native?.isSupported() ?? false;
}

export function isRunning(): boolean {
  return native?.isRunning() ?? false;
}

export async function startDrive(state: DriveState): Promise<void> {
  await native?.start(state);
}

export async function updateDrive(state: DriveState): Promise<void> {
  await native?.update(state);
}

export async function endDrive(state: DriveState): Promise<void> {
  await native?.end(state);
}
