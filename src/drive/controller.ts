import type { CarSnapshot } from '@/sources/types';

import type { DriveState } from '../../modules/drive-activity';

/** Tracks a drive across syncs so the Live Activity starts on engine-on and ends on engine-off. */
export interface DriveSession {
  startedTs: number;
  startOdometerKm: number | null;
  startLabel: string | null;
}

export type DriveAction =
  | { kind: 'start'; state: DriveState; session: DriveSession }
  | { kind: 'update'; state: DriveState }
  | { kind: 'end'; state: DriveState }
  | { kind: 'none' };

export interface DriveInput {
  car: CarSnapshot;
  /** Current session, or null if not driving. */
  session: DriveSession | null;
  now: number;
  privacy: boolean;
}

function liveState(car: CarSnapshot, session: DriveSession, now: number, privacy: boolean): DriveState {
  const t = car.telemetry;
  const odo = t.odometerKm;
  const distanceKm = odo != null && session.startOdometerKm != null ? Math.max(0, odo - session.startOdometerKm) : null;
  return {
    speedKmh: t.speedKmh,
    rpm: t.rpm,
    fuelPct: t.fuelPct,
    rangeKm: null, // filled by the caller, which knows km/l
    odometerKm: odo,
    distanceKm,
    startedTs: session.startedTs,
    title: privacy ? 'Driving' : session.startLabel ? `From ${session.startLabel}` : 'Driving',
  };
}

/**
 * Decides what to do with the Live Activity given the latest car snapshot.
 * Pure: the caller applies the action (native start/update/end) and persists the session.
 */
export function nextDriveAction(input: DriveInput): DriveAction {
  const { car, session, now, privacy } = input;
  const engineOn = car.telemetry.engineOn;

  if (engineOn && !session) {
    const newSession: DriveSession = {
      startedTs: car.telemetry.ts || now,
      startOdometerKm: car.telemetry.odometerKm,
      startLabel: car.parking?.location.label ?? null,
    };
    return { kind: 'start', state: liveState(car, newSession, now, privacy), session: newSession };
  }
  if (engineOn && session) {
    return { kind: 'update', state: liveState(car, session, now, privacy) };
  }
  if (!engineOn && session) {
    return { kind: 'end', state: liveState(car, session, now, privacy) };
  }
  return { kind: 'none' };
}
