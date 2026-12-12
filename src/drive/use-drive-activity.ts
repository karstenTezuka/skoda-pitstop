import { useEffect, useRef } from 'react';

import { aggregateKmPerL, DEFAULT_KM_PER_L, fillsKmPerL, litresFromPct, rangeKm } from '@/domain/fuel';
import { useCar } from '@/hub/car-store';
import { useLog } from '@/hub/log-store';
import { useSettings } from '@/hub/settings-store';

import { endDrive, isRunning, isSupported, startDrive, updateDrive } from '../../modules/drive-activity';
import { nextDriveAction, type DriveSession } from './controller';

/**
 * Runs the drive Live Activity from the cloud's engine on/off, like the official
 * app: starts when the car reports engine-on, updates speed/RPM/fuel each sync,
 * ends on engine-off. No-op in demo mode, when Live Activities are unavailable,
 * or while switched off (config/features), which also ends one already showing.
 */
export function useDriveActivity(enabled: boolean): void {
  const snapshot = useCar((s) => s.snapshot);
  const lastSyncTs = useCar((s) => s.lastSyncTs);
  const demoMode = useSettings((s) => s.demoMode);
  const privacy = useSettings((s) => s.privacyMode);
  const tankL = useSettings((s) => s.tankL);
  const session = useRef<DriveSession | null>(null);

  // Switched off: close any Live Activity left over from an earlier build.
  useEffect(() => {
    if (!enabled && isRunning()) endDrive({ startedTs: Date.now() }).catch(() => {});
  }, [enabled]);

  useEffect(() => {
    if (!enabled || demoMode || !snapshot || !isSupported()) return;

    const action = nextDriveAction({ car: snapshot, session: session.current, now: Date.now(), privacy });
    if (action.kind === 'none') return;

    // Fill in range (needs km/l from fills or trips).
    const fills = useLog.getState().fills;
    const kmPerL = fillsKmPerL(fills) ?? aggregateKmPerL(snapshot.trips, tankL) ?? DEFAULT_KM_PER_L;
    const pct = snapshot.telemetry.fuelPct;
    const range = pct != null ? Math.round(rangeKm(litresFromPct(pct, tankL), kmPerL)) : null;
    const state = 'state' in action ? { ...action.state, rangeKm: range } : null;

    if (action.kind === 'start' && state) {
      session.current = action.session;
      startDrive(state).catch(() => {});
    } else if (action.kind === 'update' && state) {
      updateDrive(state).catch(() => {});
    } else if (action.kind === 'end' && state) {
      endDrive(state).catch(() => {});
      session.current = null;
    }
  }, [enabled, snapshot, lastSyncTs, demoMode, privacy, tankL]);
}
