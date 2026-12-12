import { ExtensionStorage } from '@bacons/apple-targets';
import Constants from 'expo-constants';

import { batteryStatus } from '@/domain/battery';
import { DEFAULT_KM_PER_L, aggregateKmPerL, fillsKmPerL, litresFromPct, rangeKm } from '@/domain/fuel';
import { formatKm } from '@/domain/format';
import { describeDue, rankReminders } from '@/domain/reminders';
import { routeLabel } from '@/domain/trips';
import type { CarSnapshot } from '@/sources/types';
import type { FuelFill, Reminder, Trip } from '@/model/types';

import { EMPTY_SNAPSHOT, type WidgetSnapshot } from './snapshot';

/** "group.<bundle id>", matching targets/widgets/expo-target.config.js. */
const APP_GROUP = `group.${Constants.expoConfig?.ios?.bundleIdentifier ?? 'com.example.pitstop'}`;
const KEY = 'snapshot';

const storage = new ExtensionStorage(APP_GROUP);

export interface PublishInput {
  car: CarSnapshot | null;
  fills: FuelFill[];
  reminders: Reminder[];
  tankL: number;
  now: number;
  privacy: boolean;
}

/** Builds the widget snapshot from current app state (pure, so it's testable). */
export function buildSnapshot(input: PublishInput): WidgetSnapshot {
  const { car, fills, reminders, tankL, now, privacy } = input;
  if (!car) return { ...EMPTY_SNAPSHOT, writtenTs: now };

  const t = car.telemetry;
  const kmPerL = fillsKmPerL(fills) ?? aggregateKmPerL(car.trips, tankL) ?? DEFAULT_KM_PER_L;
  const litres = t.fuelPct != null ? litresFromPct(t.fuelPct, tankL) : null;
  const battery = t.batteryV != null ? batteryStatus(t.batteryV, t.engineOn) : null;

  const ranked = rankReminders(reminders, now, t.odometerKm ?? null);
  const dueSoon = ranked.find((r) => r.state !== 'ok');

  const lastTrip: Trip | undefined = car.trips[car.trips.length - 1];

  return {
    writtenTs: now,
    carName: car.profile.model || null,
    updatedTs: t.ts,
    fuelPct: t.fuelPct,
    rangeKm: litres != null ? Math.round(rangeKm(litres, kmPerL)) : null,
    odometerKm: t.odometerKm,
    batteryV: t.batteryV,
    batterySeverity: battery?.severity ?? null,
    engineOn: t.engineOn,
    milOn: t.milOn ?? false,
    parkedLabel: car.parking ? (privacy ? 'Parked' : car.parking.location.label ?? 'Last spot') : null,
    parkedSinceTs: car.parking?.since ?? null,
    nextDueLabel: dueSoon ? `${dueSoon.reminder.title} · ${describeDue(dueSoon)}` : null,
    lastTripLabel: lastTrip ? `${routeLabel(lastTrip, privacy)} · ${formatKm(lastTrip.distanceKm, 1)} km` : null,
    lastTripTs: lastTrip?.startTs ?? null,
  };
}

/** Writes the snapshot to the App Group and asks WidgetKit to refresh. */
export function publishSnapshot(input: PublishInput): void {
  try {
    const snapshot = buildSnapshot(input);
    // ExtensionStorage stores primitives; serialise to one JSON string.
    storage.set(KEY, JSON.stringify(snapshot));
    // No kind argument: refresh all of our widgets.
    ExtensionStorage.reloadWidget();
  } catch {
    // Widgets are best-effort; never let a write failure affect the app.
  }
}
