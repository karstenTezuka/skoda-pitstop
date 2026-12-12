import type { Reminder } from '@/model/types';

import { planNotifications, plansDiffer, reminderDoneKey } from './notify';

const DAY = 24 * 60 * 60 * 1000;
const now = new Date(2026, 9, 23, 12, 0).getTime();

const reminder = (o: Partial<Reminder>): Reminder => ({ id: 'r', kind: 'custom', title: 'PUC', source: 'manual', ...o });

describe('planNotifications', () => {
  it('schedules only future lead times for a date reminder', () => {
    // Due in 10 days: the 30-day lead is already past, so expect 7/1/0 -> 3 notifications.
    const plan = planNotifications([reminder({ dueTs: now + 10 * DAY })], now);
    expect(plan.map((p) => p.id)).toEqual(['r@7', 'r@1', 'r@0']);
    expect(plan.every((p) => p.fireAt > now)).toBe(true);
    expect(plan[0].fireAt).toBeLessThan(plan[1].fireAt);
  });

  it('writes human lead-time wording', () => {
    const plan = planNotifications([reminder({ dueTs: now + 2 * DAY })], now);
    expect(plan.find((p) => p.id === 'r@1')?.title).toBe('PUC due tomorrow');
    expect(plan.find((p) => p.id === 'r@0')?.title).toBe('PUC due today');
  });

  it('says what expires, when, and what to do', () => {
    const due = new Date(2026, 10, 5, 0, 0).getTime(); // Thu 5 Nov
    const [first] = planNotifications([reminder({ kind: 'puc', dueTs: due })], now);
    expect(first.title).toBe('PUC expires in 7 days');
    expect(first.subtitle).toBe('Due Thu, 5 Nov');
    expect(first.body).toBe('Get the emission test done before then to avoid a fine.');
  });

  it('skips a reminder marked done for that due date', () => {
    const dueTs = now + 10 * DAY;
    expect(planNotifications([reminder({ dueTs })], now, { [reminderDoneKey('r', dueTs)]: true })).toHaveLength(0);
  });

  it('skips km-only reminders', () => {
    expect(planNotifications([reminder({ dueKm: 20000, dueTs: undefined })], now)).toHaveLength(0);
  });

  it('skips a reminder whose due date has passed', () => {
    expect(planNotifications([reminder({ dueTs: now - DAY })], now)).toHaveLength(0);
  });
});

describe('plansDiffer', () => {
  it('detects changes in timing or wording', () => {
    const a = planNotifications([reminder({ dueTs: now + 10 * DAY })], now);
    expect(plansDiffer(a, a)).toBe(false);
    const b = planNotifications([reminder({ dueTs: now + 11 * DAY })], now);
    expect(plansDiffer(a, b)).toBe(true);
  });
});
