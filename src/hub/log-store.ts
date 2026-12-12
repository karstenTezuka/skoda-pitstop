import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { Expense, FuelFill, Reminder, TripPurpose } from '@/model/types';

import { deviceStorage } from './persist';

/** Everything the owner types in. Never overwritten by a sync. */
interface LogStore {
  fills: FuelFill[];
  expenses: Expense[];
  reminders: Reminder[];
  /** Business/personal tags by trip id; absent means personal. */
  tripPurposes: Record<string, TripPurpose>;
  /** Notes on parked spots (e.g. "Level B2, pillar 14"), by spot id. */
  parkingNotes: Record<string, string>;
  addFill(fill: Omit<FuelFill, 'id'>): FuelFill;
  addExpense(expense: Omit<Expense, 'id'>): Expense;
  addReminder(reminder: Omit<Reminder, 'id' | 'source'>): Reminder;
  remove(id: string): void;
  setTripPurpose(tripId: string, purpose: TripPurpose): void;
  setParkingNote(spotId: string, note: string): void;
  /** Drops trip tags and parking notes (they belong to the car history being deleted). */
  clearTripData(): void;
}

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export const useLog = create<LogStore>()(
  persist(
    (set) => ({
      fills: [],
      expenses: [],
      reminders: [],
      tripPurposes: {},
      parkingNotes: {},
      addFill: (fill) => {
        const entry = { ...fill, id: newId('fill') };
        set((s) => ({ fills: [...s.fills, entry] }));
        return entry;
      },
      addExpense: (expense) => {
        const entry = { ...expense, id: newId('exp') };
        set((s) => ({ expenses: [...s.expenses, entry] }));
        return entry;
      },
      addReminder: (reminder) => {
        const entry: Reminder = { ...reminder, id: newId('rem'), source: 'manual' };
        set((s) => ({ reminders: [...s.reminders, entry] }));
        return entry;
      },
      remove: (id) =>
        set((s) => ({
          fills: s.fills.filter((f) => f.id !== id),
          expenses: s.expenses.filter((e) => e.id !== id),
          reminders: s.reminders.filter((r) => r.id !== id),
        })),
      setTripPurpose: (tripId, purpose) =>
        set((s) => {
          // Store only business tags; personal is the default.
          const { [tripId]: _, ...rest } = s.tripPurposes;
          return { tripPurposes: purpose === 'business' ? { ...rest, [tripId]: purpose } : rest };
        }),
      clearTripData: () => set({ tripPurposes: {}, parkingNotes: {} }),
      setParkingNote: (spotId, note) =>
        set((s) => {
          const { [spotId]: _, ...rest } = s.parkingNotes;
          const text = note.trim();
          return { parkingNotes: text ? { ...rest, [spotId]: text } : rest };
        }),
    }),
    {
      name: 'logbook',
      version: 1,
      storage: deviceStorage,
      partialize: ({ fills, expenses, reminders, tripPurposes, parkingNotes }) => ({ fills, expenses, reminders, tripPurposes, parkingNotes }),
    }
  )
);
