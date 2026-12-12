import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { Geofence, TimeFence } from '@/domain/fences';

import { deviceStorage } from './persist';

/** The owner's geofences and time fences. Checked on the phone; never sent to VW. */
interface FenceStore {
  geofences: Geofence[];
  timeFences: TimeFence[];
  saveGeofence(fence: Omit<Geofence, 'id' | 'createdTs'> & { id?: string }): void;
  saveTimeFence(fence: Omit<TimeFence, 'id' | 'createdTs'> & { id?: string }): void;
  setEnabled(id: string, enabled: boolean): void;
  remove(id: string): void;
}

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Inserts a new item or replaces the one with the same id. Saving restarts the
 * fence's clock, so an edited area or window isn't checked against old trips.
 */
function upsert<T extends { id: string; createdTs: number }>(list: T[], item: Omit<T, 'id' | 'createdTs'> & { id?: string }, prefix: string): T[] {
  const prev = item.id ? list.find((x) => x.id === item.id) : undefined;
  const next = { ...item, id: prev?.id ?? newId(prefix), createdTs: Date.now() } as T;
  return prev ? list.map((x) => (x.id === prev.id ? next : x)) : [...list, next];
}

export const useFences = create<FenceStore>()(
  persist(
    (set) => ({
      geofences: [],
      timeFences: [],
      saveGeofence: (fence) => set((s) => ({ geofences: upsert(s.geofences, fence, 'geo') })),
      saveTimeFence: (fence) => set((s) => ({ timeFences: upsert(s.timeFences, fence, 'time') })),
      setEnabled: (id, enabled) =>
        set((s) => ({
          geofences: s.geofences.map((f) => (f.id === id ? { ...f, enabled } : f)),
          timeFences: s.timeFences.map((f) => (f.id === id ? { ...f, enabled } : f)),
        })),
      remove: (id) =>
        set((s) => ({ geofences: s.geofences.filter((f) => f.id !== id), timeFences: s.timeFences.filter((f) => f.id !== id) })),
    }),
    {
      name: 'fences',
      version: 1,
      storage: deviceStorage,
      partialize: ({ geofences, timeFences }) => ({ geofences, timeFences }),
    }
  )
);
