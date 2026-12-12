/**
 * Place names for trip ends. VW sends only coordinates, so names come from a
 * reverse-geocoding lookup, cached by a ~100 m grid key so each spot is looked
 * up once. Pure functions; the lookup and storage live elsewhere.
 */
import type { Place, Trip } from '@/model/types';

/**
 * "Indiranagar, Bengaluru": neighbourhood plus city, so two areas with similar
 * names in different cities don't read as the same place. Falls back to
 * whichever part exists.
 */
export function placeLabel(parts: { subLocality?: string; locality?: string; name?: string } | null): string | null {
  if (!parts) return null;
  const { subLocality, locality, name } = parts;
  if (subLocality && locality && !subLocality.includes(locality)) return `${subLocality}, ${locality}`;
  return subLocality ?? locality ?? name ?? null;
}

/** Three decimals ≈ 110 m: near enough to share a name, coarse enough to reuse it. */
export function placeKey(p: { lat: number; lon: number }): string {
  return `${p.lat.toFixed(3)},${p.lon.toFixed(3)}`;
}

function known(p: Place): boolean {
  return p.lat !== 0 || p.lon !== 0;
}

/** Trip ends not yet looked up, newest trips first, unique by key. */
export function pendingPlaces(trips: Trip[], labels: Record<string, string>, limit: number): Place[] {
  const out = new Map<string, Place>();
  for (const t of [...trips].sort((a, b) => b.startTs - a.startTs)) {
    for (const p of [t.end, t.start]) {
      if (out.size >= limit) return [...out.values()];
      const key = placeKey(p);
      if (known(p) && !(key in labels) && !out.has(key)) out.set(key, p);
    }
  }
  return [...out.values()];
}

/** Applies cached names (they win over existing ones: VW never sends names). Returns the new list and the trips that changed. */
export function applyLabels(trips: Trip[], labels: Record<string, string>): { trips: Trip[]; changed: Trip[] } {
  const changed: Trip[] = [];
  const next = trips.map((t) => {
    const start = withLabel(t.start, labels);
    const end = withLabel(t.end, labels);
    if (start === t.start && end === t.end) return t;
    const updated = { ...t, start, end };
    changed.push(updated);
    return updated;
  });
  return { trips: changed.length ? next : trips, changed };
}

/** The place with its cached name, or the same object when there's no (different) cached name. */
export function withLabel<T extends Place>(p: T, labels: Record<string, string>): T {
  if (!known(p)) return p;
  const label = labels[placeKey(p)];
  return label && label !== p.label ? { ...p, label } : p;
}
