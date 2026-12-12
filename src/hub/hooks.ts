import { useEffect, useMemo, useState } from 'react';

import {
  aggregateKmPerL,
  DEFAULT_KM_PER_L,
  detectRefuelsFromTrips,
  fillsKmPerL,
  litresFromPct,
  rangeKm,
  unloggedRefuels,
  type DetectedRefuel,
} from '@/domain/fuel';
import { buildReminders, rankReminders, type ReminderStatus } from '@/domain/reminders';
import { parkingHistory, type ParkedSpot } from '@/domain/parking';
import { filterByPurpose } from '@/domain/trips';
import type { Expense, FuelFill, Kind, Telemetry, Trip } from '@/model/types';
import { generateMockData } from '@/sources/mock';

import { useCar } from './car-store';
import { useLog } from './log-store';
import { useSettings } from './settings-store';

/** Current time, re-rendering every `intervalMs` so "4 min ago" labels stay true. */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Trips matching the Business/Personal filter the owner picked; undefined before any data. */
export function useFilteredTrips(): Trip[] | undefined {
  const trips = useCar((s) => s.snapshot?.trips);
  const purposes = useLog((s) => s.tripPurposes);
  const filter = useSettings((s) => s.tripFilter);
  return useMemo(() => (trips ? filterByPurpose(trips, purposes, filter) : undefined), [trips, purposes, filter]);
}

/** Parked spots, newest first; the first has `until: null` while the car is still there. */
export function useParkingHistory(): ParkedSpot[] {
  const trips = useCar((s) => s.snapshot?.trips);
  const events = useCar((s) => s.snapshot?.events);
  return useMemo(() => parkingHistory(trips ?? [], events ?? []), [trips, events]);
}

export interface LogEntries {
  fills: FuelFill[];
  expenses: Expense[];
  /** True when sample entries are mixed in (demo mode). */
  includesSamples: boolean;
}

/** The owner's entries, plus generated samples while in demo mode. */
export function useLogEntries(): LogEntries {
  const fills = useLog((s) => s.fills);
  const expenses = useLog((s) => s.expenses);
  const demoMode = useSettings((s) => s.demoMode);
  const demoCar = useSettings((s) => s.demoCar);
  const lastSyncTs = useCar((s) => s.lastSyncTs);

  return useMemo(() => {
    if (!demoMode || lastSyncTs == null) return { fills, expenses, includesSamples: false };
    const sample = generateMockData(lastSyncTs, 7, demoCar);
    return {
      fills: [...fills, ...sample.fills],
      expenses: [...expenses, ...sample.expenses],
      includesSamples: true,
    };
  }, [fills, expenses, demoMode, demoCar, lastSyncTs]);
}

export interface FuelState {
  pct: number;
  litres: number;
  tankL: number;
  kmPerL: number;
  /** Where km/l came from — shown as a footnote. */
  kmPerLBasis: 'fills' | 'trips' | 'default';
  rangeKm: number;
  ts: number;
  kind: Kind;
  low: boolean;
}

/** Freshest telemetry: the live feed when one is running, else the last sync. */
export function useTelemetry(): Telemetry | null {
  return useCar((s) => s.live ?? s.snapshot?.telemetry ?? null);
}

export function useFuel(): FuelState | null {
  const telemetry = useCar((s) => s.snapshot?.telemetry);
  const trips = useCar((s) => s.snapshot?.trips);
  const tankL = useSettings((s) => s.tankL);
  const { fills } = useLogEntries();

  return useMemo(() => {
    if (!telemetry || telemetry.fuelPct == null) return null;
    const fromFills = fillsKmPerL(fills);
    const fromTrips = trips ? aggregateKmPerL(trips, tankL) : null;
    const kmPerL = fromFills ?? fromTrips ?? DEFAULT_KM_PER_L;
    const litres = litresFromPct(telemetry.fuelPct, tankL);
    return {
      pct: telemetry.fuelPct,
      litres,
      tankL,
      kmPerL,
      kmPerLBasis: fromFills != null ? 'fills' : fromTrips != null ? 'trips' : 'default',
      rangeKm: rangeKm(litres, kmPerL),
      ts: telemetry.ts,
      kind: 'measured',
      low: telemetry.fuelPct < 15,
    };
  }, [telemetry, trips, tankL, fills]);
}

/** Cloud-provided document dates + service schedule + the owner's own reminders, most urgent first. */
export function useReminders(now: number): ReminderStatus[] {
  const profile = useCar((s) => s.snapshot?.profile);
  const odometerKm = useCar((s) => s.snapshot?.telemetry.odometerKm ?? null);
  const manual = useLog((s) => s.reminders);
  const serviceIntervalKm = useSettings((s) => s.serviceIntervalKm);
  const serviceIntervalMonths = useSettings((s) => s.serviceIntervalMonths);
  const lastServiceKm = useSettings((s) => s.lastServiceKm);
  const lastServiceTs = useSettings((s) => s.lastServiceTs);

  return useMemo(
    () =>
      rankReminders(
        buildReminders({ profile, odometerKm, manual, serviceIntervalKm, serviceIntervalMonths, lastServiceKm, lastServiceTs }),
        now,
        odometerKm
      ),
    [manual, profile, odometerKm, serviceIntervalKm, serviceIntervalMonths, lastServiceKm, lastServiceTs, now]
  );
}

/** Refuels seen in trip data that the owner hasn't logged yet (last 30 days). */
export function useUnloggedRefuels(now: number): DetectedRefuel[] {
  const trips = useCar((s) => s.snapshot?.trips);
  const tankL = useSettings((s) => s.tankL);
  const { fills } = useLogEntries();
  return useMemo(() => {
    if (!trips) return [];
    const recent = trips.filter((t) => t.startTs > now - 30 * 24 * 60 * 60 * 1000);
    return unloggedRefuels(detectRefuelsFromTrips(recent, tankL), fills);
  }, [trips, tankL, fills, now]);
}
