import type { Reminder, VehicleProfile } from '@/model/types';

const DAY_MS = 24 * 60 * 60 * 1000;

export type DueState = 'ok' | 'soon' | 'overdue';

export interface ReminderStatus {
  reminder: Reminder;
  state: DueState;
  daysLeft: number | null;
  kmLeft: number | null;
  /** Lower = more urgent. Days, with km converted at ~40 km/day. */
  urgency: number;
}

export const SOON_DAYS = 30;
export const SOON_KM = 1000;
/** Rough daily distance used to compare km-based and date-based due items. */
const KM_PER_DAY = 40;

export function reminderStatus(reminder: Reminder, now: number, odometerKm: number | null): ReminderStatus {
  const daysLeft = reminder.dueTs != null ? Math.ceil((reminder.dueTs - now) / DAY_MS) : null;
  const kmLeft =
    reminder.dueKm != null && odometerKm != null ? Math.round(reminder.dueKm - odometerKm) : null;

  const overdue = (daysLeft != null && daysLeft < 0) || (kmLeft != null && kmLeft < 0);
  const soon = (daysLeft != null && daysLeft <= SOON_DAYS) || (kmLeft != null && kmLeft <= SOON_KM);

  const candidates = [daysLeft, kmLeft != null ? kmLeft / KM_PER_DAY : null].filter(
    (n): n is number => n != null
  );
  const urgency = candidates.length ? Math.min(...candidates) : Number.POSITIVE_INFINITY;

  return { reminder, state: overdue ? 'overdue' : soon ? 'soon' : 'ok', daysLeft, kmLeft, urgency };
}

/** All reminders with status, most urgent first. */
export function rankReminders(reminders: Reminder[], now: number, odometerKm: number | null): ReminderStatus[] {
  return reminders
    .map((r) => reminderStatus(r, now, odometerKm))
    .sort((a, b) => a.urgency - b.urgency);
}

/** Short human text, e.g. "in 12 days", "3 days overdue", "in 840 km". */
export function describeDue(status: ReminderStatus): string {
  const { daysLeft, kmLeft } = status;
  const parts: string[] = [];
  if (daysLeft != null) {
    if (daysLeft < 0) parts.push(`${-daysLeft} ${plural(-daysLeft, 'day')} overdue`);
    else if (daysLeft === 0) parts.push('today');
    else parts.push(`in ${daysLeft} ${plural(daysLeft, 'day')}`);
  }
  if (kmLeft != null) {
    const km = kmLeft.toLocaleString('en-IN');
    parts.push(kmLeft < 0 ? `${(-kmLeft).toLocaleString('en-IN')} km over` : `in ${km} km`);
  }
  return parts.join(' · ') || 'no due date';
}

function plural(n: number, word: string): string {
  return n === 1 ? word : `${word}s`;
}

export interface ReminderInputs {
  profile: VehicleProfile | null | undefined;
  odometerKm: number | null;
  manual: Reminder[];
  serviceIntervalKm: number;
  serviceIntervalMonths: number;
  lastServiceKm: number | null;
  lastServiceTs: number | null;
}

/**
 * Every reminder: document dates from the VW profile, the service schedule and the
 * owner's own. One builder for the app and the background task, so a background
 * run never drops (and cancels) reminders the app would show.
 */
export function buildReminders(i: ReminderInputs): Reminder[] {
  const list: Reminder[] = [...i.manual];
  if (i.profile) {
    const source = 'cloud' as const;
    if (i.profile.insuranceExpiry) list.push({ id: 'insurance', kind: 'insurance', title: 'Insurance renewal', dueTs: i.profile.insuranceExpiry, source });
    if (i.profile.pucExpiry) list.push({ id: 'puc', kind: 'puc', title: 'PUC certificate', dueTs: i.profile.pucExpiry, source });
    if (i.profile.warrantyEnd) list.push({ id: 'warranty', kind: 'warranty', title: 'Warranty ends', dueTs: i.profile.warrantyEnd, source });
    if (i.profile.connectivityEnd) {
      list.push({ id: 'connectivity', kind: 'connectivity', title: 'Connected services plan', dueTs: i.profile.connectivityEnd, source });
    }
  }
  const service = nextService(i.odometerKm, i.serviceIntervalKm, i.serviceIntervalMonths, i.lastServiceKm, i.lastServiceTs);
  if (service) list.push({ id: 'service', kind: 'service', title: 'Periodic service', ...service, source: 'derived' });
  return list;
}

function nextService(
  odometerKm: number | null,
  intervalKm: number,
  intervalMonths: number,
  lastKm: number | null,
  lastTs: number | null
): { dueKm?: number; dueTs?: number } | null {
  if (odometerKm == null && lastTs == null) return null;
  // Without a logged service, assume the schedule runs from zero km.
  const baseKm = lastKm ?? Math.floor((odometerKm ?? 0) / intervalKm) * intervalKm;
  const out: { dueKm?: number; dueTs?: number } = { dueKm: baseKm + intervalKm };
  if (lastTs != null) {
    const d = new Date(lastTs);
    d.setMonth(d.getMonth() + intervalMonths);
    out.dueTs = d.getTime();
  }
  return out;
}
