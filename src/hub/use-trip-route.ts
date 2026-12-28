import { useEffect, useState } from 'react';

import { vwClient } from '@/cloud/provider';
import { loadTripRoute, saveTripRoute } from '@/db/database';
import { distanceKm } from '@/domain/fences';
import { pickRoute, simplify, straightRoute, type TripRoute } from '@/domain/route';
import type { GeoPoint, Trip } from '@/model/types';

import { drivingRoutes, isAvailable } from '../../modules/route-directions';

/** Length of a recorded path, km. */
function pathKm(points: GeoPoint[]): number {
  let km = 0;
  for (let i = 1; i < points.length; i++) km += distanceKm(points[i - 1], points[i]);
  return km;
}

function known(p: { lat: number; lon: number }): boolean {
  return p.lat !== 0 || p.lon !== 0;
}

/**
 * The trip's estimated road route: from the on-phone cache, or asked from
 * Apple Maps once and kept. Falls back to the straight start→end line (not
 * cached, so it's retried next time). Skipped while `enabled` is false
 * (privacy mode hides the map, so nothing is sent to Apple Maps).
 */
export function useTripRoute(trip: Trip | undefined, enabled: boolean): { route: TripRoute | null; loading: boolean } {
  // Results are keyed by trip id, so switching trips never shows the previous route.
  const [result, setResult] = useState<{ tripId: string; route: TripRoute } | null>(null);
  const tripId = trip?.id;
  // eSIM trips can miss a start or end point but still carry a recorded GPS path, so try those too.
  const recordable = Boolean(trip && trip.source === 'cloud' && vwClient().isInbuilt);
  const wanted = Boolean(trip && enabled && ((known(trip.start) && known(trip.end)) || recordable));

  useEffect(() => {
    if (!trip || !wanted) return;
    let cancelled = false;
    (async () => {
      const cached = await loadTripRoute(trip.id).catch(() => null);
      // A cached recorded path is final; a cached Apple estimate is replaced once the car's own path is available.
      if (cached && (cached.kind === 'gps' || trip.source !== 'cloud' || !vwClient().isInbuilt)) {
        if (!cancelled) setResult({ tripId: trip.id, route: cached });
        return;
      }
      // eSIM cars record the actual GPS path of each trip: use it instead of an estimate.
      if (trip.source === 'cloud' && vwClient().isInbuilt) {
        const path = await vwClient()
          .getTripPath(trip.id)
          .catch(() => [] as GeoPoint[]);
        if (path.length >= 2) {
          const recorded: TripRoute = { tripId: trip.id, kind: 'gps', points: simplify(path), distanceKm: pathKm(path), fetchedTs: Date.now() };
          await saveTripRoute(recorded).catch(() => {});
          if (!cancelled) setResult({ tripId: trip.id, route: recorded });
          return;
        }
        if (cached) {
          if (!cancelled) setResult({ tripId: trip.id, route: cached });
          return;
        }
      }
      // An Apple estimate needs both ends; without them there's nothing to draw.
      if (!known(trip.start) || !known(trip.end)) {
        if (!cancelled) setResult({ tripId: trip.id, route: straightRoute(trip.id, trip.end, trip.end, Date.now()) });
        return;
      }
      const options = isAvailable() ? await drivingRoutes(trip.start, trip.end) : null;
      const best = pickRoute(
        (options ?? []).map((o) => ({ distanceKm: o.distanceM / 1000, points: o.points.map(([lat, lon]) => ({ lat, lon })) })),
        trip.distanceKm
      );
      if (best) {
        const fetched: TripRoute = { tripId: trip.id, kind: 'road', points: simplify(best.points), distanceKm: best.distanceKm, fetchedTs: Date.now() };
        await saveTripRoute(fetched).catch(() => {});
        if (!cancelled) setResult({ tripId: trip.id, route: fetched });
      } else if (!cancelled) {
        setResult({ tripId: trip.id, route: straightRoute(trip.id, trip.start, trip.end, Date.now()) });
      }
    })();
    return () => {
      cancelled = true;
    };
    // Re-run only for another trip (the trip object is recreated on every sync).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId, wanted]);

  const route = wanted && result != null && result.tripId === tripId ? result.route : null;
  return { route, loading: wanted && route == null };
}
