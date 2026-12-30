import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { FEATURES } from '@/config/features';
import type { Paise } from '@/domain/money';
import { DEFAULT_SPEED_LIMIT_KMH, type AlertMarker } from '@/domain/alerts';
import type { TripFilter } from '@/domain/trips';
import type { CarEventType } from '@/model/types';

import type { DemoCar } from '@/sources/mock';

import { deviceStorage } from './persist';

export interface Settings {
  tankL: number;
  /** Petrol price per litre, paise. Updated from the latest fill-up. */
  fuelPricePaise: Paise;
  /** Hide reg no, VIN and exact places in the UI (for screenshots). */
  privacyMode: boolean;
  /** Show generated demo data instead of a real account. */
  demoMode: boolean;
  /** Which sample car demo mode shows. */
  demoCar: DemoCar;
  /** Owner wants local reminders for documents and service. */
  notificationsEnabled: boolean;
  /** Service schedule. Check your car's service booklet. */
  serviceIntervalKm: number;
  serviceIntervalMonths: number;
  lastServiceKm: number | null;
  lastServiceTs: number | null;
  /** Which trips the Trips list and Insights show. */
  tripFilter: TripFilter;
  /** Light or dark look; auto follows the phone. */
  appearance: Appearance;
  /** Registration number typed in by the owner, for when Skoda's account has none. */
  regNoOverride: string | null;
  /** Per-type alert notifications; missing types use the defaults in domain/alerts. */
  alertPrefs: Partial<Record<CarEventType, boolean>>;
  /** Speed for Pitstop's own speeding alert. */
  speedLimitKmh: number;
  /** Which alerts have already been notified (see domain/alerts). */
  alertMarker: AlertMarker;
  /** When the alerts feed was last opened; newer alerts count as unread. Null until first sync. */
  alertsSeenTs: number | null;
  /** Alerts the owner answered "That was me" to, by id, with when. */
  acknowledgedAlerts: Record<string, number>;
  /** Reminders marked done from a notification, by reminderDoneKey. */
  doneReminders: Record<string, true>;
}

export type Appearance = 'auto' | 'light' | 'dark';

interface SettingsStore extends Settings {
  update(patch: Partial<Settings>): void;
}

export const DEFAULT_SETTINGS: Settings = {
  tankL: 45,
  fuelPricePaise: 9_480,
  privacyMode: false,
  demoMode: false,
  demoCar: 'slavia',
  notificationsEnabled: true,
  serviceIntervalKm: 15_000,
  serviceIntervalMonths: 12,
  lastServiceKm: null,
  lastServiceTs: null,
  tripFilter: 'all',
  appearance: 'auto',
  regNoOverride: null,
  alertPrefs: {},
  speedLimitKmh: DEFAULT_SPEED_LIMIT_KMH,
  alertMarker: { baselineTs: null, seen: {} },
  alertsSeenTs: null,
  acknowledgedAlerts: {},
  doneReminders: {},
};

/** v2: the alert marker keeps seen ids with their time (was a plain id list). Everything else is kept. */
export function migrateSettings(persisted: unknown, version: number): SettingsStore {
  const state = (persisted ?? {}) as Partial<Settings> & { alertMarker?: { baselineTs?: number | null } };
  if (version < 2 && state.alertMarker) {
    state.alertMarker = { baselineTs: state.alertMarker.baselineTs ?? null, seen: {} };
  }
  return state as SettingsStore;
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      update: (patch) => set(patch),
    }),
    {
      name: 'settings',
      version: 2,
      storage: deviceStorage,
      migrate: migrateSettings,
      // A release build never shows sample data, even if a dev build left demo mode on.
      merge: (persisted, current) => ({ ...current, ...(persisted as Partial<Settings>), ...(FEATURES.demo ? {} : { demoMode: false }) }),
    }
  )
);
