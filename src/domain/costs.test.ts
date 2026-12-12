import type { Expense, FuelFill } from '@/model/types';

import { costPerKmPaise, mergeEntries, summarizeCosts } from './costs';

const fill = (ts: number, amountPaise: number): FuelFill => ({
  id: `f${ts}`,
  ts,
  litres: 10,
  amountPaise,
  odometerKm: 0,
  full: true,
});
const expense = (ts: number, amountPaise: number, category: Expense['category'] = 'toll'): Expense => ({
  id: `e${ts}`,
  ts,
  category,
  amountPaise,
});

describe('summarizeCosts', () => {
  it('sums fuel and other spend inside the window only', () => {
    const s = summarizeCosts([fill(5, 300_000), fill(50, 999)], [expense(6, 10_000), expense(7, 5_000, 'wash')], 0, 10);
    expect(s.fuelPaise).toBe(300_000);
    expect(s.otherPaise).toBe(15_000);
    expect(s.totalPaise).toBe(315_000);
    expect(s.byCategory).toEqual({ fuel: 300_000, toll: 10_000, wash: 5_000 });
  });
});

describe('costPerKmPaise', () => {
  it('divides by distance and handles zero', () => {
    expect(costPerKmPaise(100_000, 200)).toBe(500);
    expect(costPerKmPaise(100_000, 0)).toBeNull();
  });
});

describe('mergeEntries', () => {
  it('interleaves newest first', () => {
    const merged = mergeEntries([fill(1, 1), fill(3, 1)], [expense(2, 1)]);
    expect(merged.map((e) => e.ts)).toEqual([3, 2, 1]);
  });
});
