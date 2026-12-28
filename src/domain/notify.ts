import type { Reminder, ReminderKind } from '@/model/types';

/** A notification to schedule for a date-based reminder. */
export interface PlannedNotification {
  /** Stable id so re-planning replaces rather than duplicates. */
  id: string;
  reminderId: string;
  title: string;
  /** "Due Thu, 5 Nov". */
  subtitle: string;
  body: string;
  /** When to fire, epoch ms (always in the future). */
  fireAt: number;
  /** The due date this lead-time counts down to. */
  dueTs: number;
}

const DAY = 24 * 60 * 60 * 1000;
/** How many days before the due date to warn, and a morning hour to fire at. */
export const LEAD_DAYS = [30, 7, 1, 0];
const FIRE_HOUR = 9;

function atHour(dueTs: number, daysBefore: number, hour: number): number {
  const d = new Date(dueTs - daysBefore * DAY);
  d.setHours(hour, 0, 0, 0);
  return d.getTime();
}

function leadLabel(daysBefore: number): string {
  if (daysBefore === 0) return 'today';
  if (daysBefore === 1) return 'tomorrow';
  return `in ${daysBefore} days`;
}

/** What expires, how it's said, and one useful line, per kind. */
const REMINDER_COPY: Record<ReminderKind, { verb: (title: string) => string; tip: string }> = {
  insurance: { verb: () => 'Insurance expires', tip: 'Renew before it lapses so you stay covered.' },
  puc: { verb: () => 'PUC expires', tip: 'Get the emission test done before then to avoid a fine.' },
  warranty: { verb: () => 'Warranty ends', tip: 'Book any warranty repairs before it ends.' },
  service: { verb: () => 'Service due', tip: 'Book a slot with your workshop.' },
  connectivity: { verb: () => 'Connected services plan ends', tip: 'Renew it in the MySkoda app to keep live car data.' },
  custom: { verb: (title) => `${title} due`, tip: 'Open Skoda Pitstop to mark it done.' },
};

const dueFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

/** Key for "Mark as done": one reminder at one due date. */
export function reminderDoneKey(reminderId: string, dueTs: number): string {
  return `${reminderId}@${dueTs}`;
}

/**
 * Plans the future notifications for date-based reminders. Each reminder yields
 * up to one per lead time, only for lead times still ahead of `now`.
 * Km-only reminders and ones marked done are skipped.
 */
export function planNotifications(reminders: Reminder[], now: number, done: Record<string, true> = {}): PlannedNotification[] {
  const out: PlannedNotification[] = [];
  for (const r of reminders) {
    if (r.dueTs == null || reminderDoneKey(r.id, r.dueTs) in done) continue;
    const copy = REMINDER_COPY[r.kind];
    for (const days of LEAD_DAYS) {
      const fireAt = atHour(r.dueTs, days, FIRE_HOUR);
      if (fireAt <= now) continue;
      out.push({
        id: `${r.id}@${days}`,
        reminderId: r.id,
        title: `${copy.verb(r.title)} ${leadLabel(days)}`,
        subtitle: `Due ${dueFmt.format(r.dueTs)}`,
        body: copy.tip,
        fireAt,
        dueTs: r.dueTs,
      });
    }
  }
  return out.sort((a, b) => a.fireAt - b.fireAt);
}

/** True when the two plans differ, so we only reschedule when something changed. */
export function plansDiffer(a: PlannedNotification[], b: PlannedNotification[]): boolean {
  if (a.length !== b.length) return true;
  const key = (n: PlannedNotification) => `${n.id}:${n.fireAt}:${n.title}:${n.body}`;
  const setA = new Set(a.map(key));
  return b.some((n) => !setA.has(key(n)));
}
