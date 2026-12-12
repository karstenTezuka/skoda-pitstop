import type { Expense, ExpenseCategory, FuelFill } from '@/model/types';

import type { Paise } from './money';

export interface CostSummary {
  fuelPaise: Paise;
  otherPaise: Paise;
  totalPaise: Paise;
  byCategory: Partial<Record<ExpenseCategory, Paise>>;
}

/** Spend in [fromTs, toTs), fuel from fill-ups plus every other expense. */
export function summarizeCosts(fills: FuelFill[], expenses: Expense[], fromTs: number, toTs: number): CostSummary {
  const inRange = (ts: number) => ts >= fromTs && ts < toTs;
  const byCategory: Partial<Record<ExpenseCategory, Paise>> = {};
  let fuelPaise = 0;
  for (const f of fills) {
    if (inRange(f.ts)) fuelPaise += f.amountPaise;
  }
  if (fuelPaise > 0) byCategory.fuel = fuelPaise;
  let otherPaise = 0;
  for (const e of expenses) {
    if (!inRange(e.ts)) continue;
    otherPaise += e.amountPaise;
    byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amountPaise;
  }
  return { fuelPaise, otherPaise, totalPaise: fuelPaise + otherPaise, byCategory };
}

/** All-in running cost per km; null when no distance. */
export function costPerKmPaise(totalPaise: Paise, distanceKm: number): number | null {
  return distanceKm > 0 ? totalPaise / distanceKm : null;
}

export type LogEntry = { type: 'fuel'; ts: number; item: FuelFill } | { type: 'expense'; ts: number; item: Expense };

/** Fill-ups and expenses in one list, newest first. */
export function mergeEntries(fills: FuelFill[], expenses: Expense[]): LogEntry[] {
  const entries: LogEntry[] = [
    ...fills.map((item) => ({ type: 'fuel' as const, ts: item.ts, item })),
    ...expenses.map((item) => ({ type: 'expense' as const, ts: item.ts, item })),
  ];
  return entries.sort((a, b) => b.ts - a.ts);
}
