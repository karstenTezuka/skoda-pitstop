import { useEffect } from 'react';

import { pendingPlaces, placeKey, placeLabel } from '@/domain/places';

import { placeName } from '../../modules/route-directions';

import { useCar } from './car-store';
import { usePlaces } from './place-store';
import { useSettings } from './settings-store';

/** Apple allows about 50 reverse-geocoding requests a minute; stay well under it. */
const GAP_MS = 2000;
/** Look up at most this many new spots per sync. */
const PER_SYNC = 30;

/**
 * After each real sync, looks up names for trip ends not seen before, one at
 * a time, and applies them to the loaded trips. Off in demo mode
 * (sample trips already have names).
 */
export function usePlaceLabels(): void {
  const lastSyncTs = useCar((s) => s.lastSyncTs);
  const demoMode = useSettings((s) => s.demoMode);
  // Privacy mode hides places, so don't send trip coordinates to Apple either.
  const privacy = useSettings((s) => s.privacyMode);
  const labels = usePlaces((s) => s.labels);

  // The cache loads from storage asynchronously; apply it whenever it changes.
  useEffect(() => {
    useCar.getState().applyPlaces();
  }, [labels]);

  useEffect(() => {
    if (demoMode || privacy || lastSyncTs == null) return;
    let cancelled = false;
    (async () => {
      const trips = useCar.getState().snapshot?.trips ?? [];
      const parked = useCar.getState().snapshot?.parking?.location;
      const pending = pendingPlaces(trips, usePlaces.getState().labels, PER_SYNC);
      if (parked && !(placeKey(parked) in usePlaces.getState().labels)) pending.unshift(parked);
      for (const [i, p] of pending.entries()) {
        if (i > 0) await new Promise((r) => setTimeout(r, GAP_MS));
        if (cancelled) return;
        const result = await placeName(p);
        // Offline or throttled: stop and try the rest after the next sync.
        if (result.status === 'error') return;
        // Remember places Apple has no name for too ("" = none), so they aren't asked again.
        usePlaces.getState().add({ [placeKey(p)]: result.status === 'found' ? (placeLabel(result.parts) ?? '') : '' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lastSyncTs, demoMode, privacy]);
}
