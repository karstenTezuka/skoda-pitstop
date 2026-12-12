/**
 * CSV exports the owner can share (e.g. a business-trip claim, or a spreadsheet
 * of running costs). Place names only, never raw coordinates. Pure functions.
 */
import type { Expense, FuelFill, Trip, TripPurpose } from '@/model/types';

import { purposeOf } from './trips';

/** Quotes a field when it holds a comma, quote or newline (RFC 4180). */
export function csvField(value: string | number | null | undefined): string {
  if (value == null) return '';
  const s = String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function row(values: (string | number | null | undefined)[]): string {
  return values.map(csvField).join(',');
}

/** Local date and time, "2026-10-23" and "21:10", so spreadsheets sort them. */
function dateParts(ts: number): [string, string] {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return [`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, `${pad(d.getHours())}:${pad(d.getMinutes())}`];
}

const rupees = (paise: number) => (paise / 100).toFixed(2);

/** Trips oldest first, with purpose; `costPaise` gives an estimated fuel cost per trip when known. */
export function tripsCsv(trips: Trip[], purposes: Record<string, TripPurpose>, costPaise: (t: Trip) => number | null): string {
  const lines = [
    row(['date', 'start_time', 'end_time', 'purpose', 'from', 'to', 'distance_km', 'duration_min', 'driver_score', 'est_fuel_cost_inr']),
  ];
  for (const t of [...trips].sort((a, b) => a.startTs - b.startTs)) {
    const [date, start] = dateParts(t.startTs);
    const cost = costPaise(t);
    lines.push(
      row([
        date,
        start,
        dateParts(t.endTs)[1],
        purposeOf(t, purposes),
        t.start.label ?? '',
        t.end.label ?? '',
        t.distanceKm.toFixed(1),
        Math.round((t.drivingS + t.idleS) / 60),
        t.driverScore,
        cost != null ? rupees(cost) : '',
      ])
    );
  }
  return lines.join('\n');
}

/** Fill-ups and expenses oldest first, one row each. */
export function logbookCsv(fills: FuelFill[], expenses: Expense[]): string {
  const entries = [
    ...fills.map((f) => ({ ts: f.ts, cells: ['fuel', rupees(f.amountPaise), f.litres.toFixed(2), f.odometerKm, f.full ? 'yes' : 'no', f.station ?? ''] })),
    ...expenses.map((e) => ({ ts: e.ts, cells: [e.category, rupees(e.amountPaise), '', '', '', e.note ?? ''] })),
  ].sort((a, b) => a.ts - b.ts);
  const lines = [row(['date', 'time', 'category', 'amount_inr', 'litres', 'odometer_km', 'full_tank', 'note'])];
  for (const e of entries) lines.push(row([...dateParts(e.ts), ...e.cells]));
  return lines.join('\n');
}
