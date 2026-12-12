import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage } from './persist';

/** Cached place names by grid key (domain/places). An empty string means "looked up, no name". */
interface PlaceStore {
  labels: Record<string, string>;
  add(entries: Record<string, string>): void;
  clear(): void;
}

export const usePlaces = create<PlaceStore>()(
  persist(
    (set) => ({
      labels: {},
      add: (entries) => set((s) => ({ labels: { ...s.labels, ...entries } })),
      clear: () => set({ labels: {} }),
    }),
    // v2: labels became "neighbourhood, city"; drop v1 names so they're looked up again.
    { name: 'places', version: 2, storage: deviceStorage, migrate: () => ({ labels: {} }) }
  )
);
