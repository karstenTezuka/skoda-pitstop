import { create } from 'zustand';

import type { LivePosition } from '@/cloud/mappers';
import { extendTrail } from '@/domain/live';

export type LiveState = 'off' | 'connecting' | 'live' | 'reconnecting' | 'closed';

/** Live tracking state: kept in memory only (positions are never stored). */
interface LiveStore {
  state: LiveState;
  error: string | null;
  /** Newest reported position. */
  position: LivePosition | null;
  /** The drive in progress, oldest first; cleared when the engine stops. */
  trail: LivePosition[];
  /** Updates received this session, and how many of them carried a position. */
  pushes: number;
  fixes: number;
  setState(state: LiveState, error?: string): void;
  countPush(): void;
  addFix(fix: LivePosition): void;
  clearTrail(): void;
}

export const useLive = create<LiveStore>()((set) => ({
  state: 'off',
  error: null,
  position: null,
  trail: [],
  pushes: 0,
  fixes: 0,
  setState: (state, error) => set({ state, error: error ?? null }),
  countPush: () => set((s) => ({ pushes: s.pushes + 1 })),
  addFix: (fix) => set((s) => ({ position: fix, trail: extendTrail(s.trail, fix), fixes: s.fixes + 1 })),
  clearTrail: () => set({ trail: [] }),
}));
