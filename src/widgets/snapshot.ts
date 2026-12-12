/**
 * The small, flat payload the app shares with its widgets through the App Group.
 * Kept tiny and primitive (WidgetKit reads it from UserDefaults). Every value
 * carries its own freshness via `updatedTs`; the widget shows the age.
 */
export interface WidgetSnapshot {
  /** When the app last wrote this snapshot, epoch ms. */
  writtenTs: number;
  /** The car's model name, e.g. "Virtus"; null before the first sync. */
  carName: string | null;
  /** When the underlying car data was measured, epoch ms (0 if unknown). */
  updatedTs: number;
  fuelPct: number | null;
  rangeKm: number | null;
  odometerKm: number | null;
  batteryV: number | null;
  /** 'ok' | 'warn' | 'critical' for the battery dot. */
  batterySeverity: string | null;
  engineOn: boolean;
  milOn: boolean;
  parkedLabel: string | null;
  parkedSinceTs: number | null;
  /** Nearest due item, e.g. "PUC in 12 days"; null when nothing is due soon. */
  nextDueLabel: string | null;
  /** Last trip one-liner, e.g. "Home → Office · 8.3 km". */
  lastTripLabel: string | null;
  lastTripTs: number | null;
}

export const EMPTY_SNAPSHOT: WidgetSnapshot = {
  writtenTs: 0,
  carName: null,
  updatedTs: 0,
  fuelPct: null,
  rangeKm: null,
  odometerKm: null,
  batteryV: null,
  batterySeverity: null,
  engineOn: false,
  milOn: false,
  parkedLabel: null,
  parkedSinceTs: null,
  nextDueLabel: null,
  lastTripLabel: null,
  lastTripTs: null,
};
