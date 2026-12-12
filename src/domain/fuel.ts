import type { FuelFill, Trip } from '@/model/types';

import type { Paise } from './money';

/** Fallback economy (typical small petrol TSI) until real data accumulates. */
export const DEFAULT_KM_PER_L = 15;

export function litresFromPct(pct: number, tankL: number): number {
  return (clamp(pct, 0, 100) / 100) * tankL;
}

/** Litres burned on a trip, from the fuel-% delta. Null when unknown or not positive. */
export function tripFuelL(trip: Trip, tankL: number): number | null {
  if (trip.startFuelPct == null || trip.endFuelPct == null) return null;
  const usedPct = trip.startFuelPct - trip.endFuelPct;
  if (usedPct <= 0) return null;
  return (usedPct / 100) * tankL;
}

export function tripKmPerL(trip: Trip, tankL: number): number | null {
  const litres = tripFuelL(trip, tankL);
  if (litres == null || trip.distanceKm <= 0) return null;
  return trip.distanceKm / litres;
}

export function tripCostPaise(trip: Trip, tankL: number, pricePerLPaise: Paise): Paise | null {
  const litres = tripFuelL(trip, tankL);
  return litres == null ? null : Math.round(litres * pricePerLPaise);
}

/**
 * Real-world economy over many trips: total distance / total fuel.
 * Fuel % has ~1% resolution, so a short trip often reads 0% used and its fuel
 * shows up on a later trip. Summing every trip's signed % change (not only the
 * positive ones) keeps that fuel matched with its distance, and lets slope and
 * slosh noise cancel out. Rises above the refuel threshold are left out (the
 * tank was topped up mid-trip). Only aggregates once `minKm` exists.
 */
export function aggregateKmPerL(trips: Trip[], tankL: number, minKm = 100, refuelPct = 8): number | null {
  let km = 0;
  let usedPct = 0;
  for (const trip of trips) {
    if (trip.startFuelPct == null || trip.endFuelPct == null || trip.distanceKm <= 0) continue;
    const delta = trip.startFuelPct - trip.endFuelPct;
    if (delta <= -refuelPct) continue;
    km += trip.distanceKm;
    usedPct += delta;
  }
  const litres = (usedPct / 100) * tankL;
  if (km < minKm || litres <= 0) return null;
  return km / litres;
}

/**
 * km/l from the fill-up log, measured between consecutive full fills
 * (the classic "tank-to-tank" method). Partial fills in between are summed.
 */
export function fillsKmPerL(fills: FuelFill[]): number | null {
  const sorted = [...fills].sort((a, b) => a.odometerKm - b.odometerKm);
  let km = 0;
  let litres = 0;
  let lastFull: FuelFill | null = null;
  let pendingLitres = 0;
  for (const fill of sorted) {
    if (lastFull) pendingLitres += fill.litres;
    if (fill.full) {
      if (lastFull && fill.odometerKm > lastFull.odometerKm) {
        km += fill.odometerKm - lastFull.odometerKm;
        litres += pendingLitres;
      }
      lastFull = fill;
      pendingLitres = 0;
    }
  }
  return litres > 0 ? km / litres : null;
}

export function rangeKm(litresLeft: number, kmPerL: number): number {
  return Math.max(0, litresLeft * kmPerL);
}

/**
 * A rise of `thresholdPct` or more between two readings means fuel was added.
 * Small rises are sensor noise from slopes and sloshing.
 */
export function detectRefuel(prevPct: number, nextPct: number, thresholdPct = 8): boolean {
  return nextPct - prevPct >= thresholdPct;
}

export interface DetectedRefuel {
  /** Best estimate of when it happened: the start of the next trip. */
  ts: number;
  fromPct: number;
  toPct: number;
  odometerKm: number | null;
  /** Litres added, from the %-jump. */
  litres: number;
}

/** Finds refuels from fuel-% jumps between consecutive trips. */
export function detectRefuelsFromTrips(trips: Trip[], tankL: number, thresholdPct = 8): DetectedRefuel[] {
  const sorted = [...trips].sort((a, b) => a.startTs - b.startTs);
  const out: DetectedRefuel[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1].endFuelPct;
    const next = sorted[i].startFuelPct;
    if (prev == null || next == null || !detectRefuel(prev, next, thresholdPct)) continue;
    out.push({
      ts: sorted[i].startTs,
      fromPct: prev,
      toPct: next,
      odometerKm: sorted[i].startOdometerKm,
      litres: ((next - prev) / 100) * tankL,
    });
  }
  return out;
}

/** Refuels with no logged fill-up within `windowMs` — candidates for a "log it?" prompt. */
export function unloggedRefuels(
  refuels: DetectedRefuel[],
  fills: FuelFill[],
  windowMs = 36 * 60 * 60 * 1000
): DetectedRefuel[] {
  return refuels.filter((r) => !fills.some((f) => Math.abs(f.ts - r.ts) <= windowMs));
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** Pump prices outside this band (paise per litre) are treated as a typo. */
export const PLAUSIBLE_FUEL_PRICE = { minPaise: 6_000, maxPaise: 15_000 } as const;

export function plausibleFuelPrice(paisePerLitre: number): boolean {
  return paisePerLitre >= PLAUSIBLE_FUEL_PRICE.minPaise && paisePerLitre <= PLAUSIBLE_FUEL_PRICE.maxPaise;
}
