import type { Reminder, Trip } from '@/model/types';

import { batteryStatus } from './battery';
import { formatAge, formatDuration, maskId } from './format';
import { describeDue, rankReminders, reminderStatus } from './reminders';
import { dailyDistance, groupTripsByDay, startOfWeek, summarizeTrips, weekDailyDistance } from './trips';

const DAY = 24 * 60 * 60 * 1000;

describe('batteryStatus', () => {
  it('reads resting voltage with the engine off', () => {
    expect(batteryStatus(12.6, false).severity).toBe('ok');
    expect(batteryStatus(12.3, false).severity).toBe('warn');
    expect(batteryStatus(11.9, false).severity).toBe('critical');
  });

  it('reads alternator voltage with the engine on', () => {
    expect(batteryStatus(14.1, true).level).toBe('charging');
    expect(batteryStatus(12.8, true).level).toBe('undercharging');
    expect(batteryStatus(15.2, true).level).toBe('overcharging');
  });
});

describe('reminders', () => {
  const now = new Date(2026, 9, 22).getTime();
  const r = (o: Partial<Reminder>): Reminder => ({ id: 'r', kind: 'custom', title: 'x', source: 'manual', ...o });

  it('classifies by date and km', () => {
    expect(reminderStatus(r({ dueTs: now + 60 * DAY }), now, null).state).toBe('ok');
    expect(reminderStatus(r({ dueTs: now + 10 * DAY }), now, null).state).toBe('soon');
    expect(reminderStatus(r({ dueTs: now - 2 * DAY }), now, null).state).toBe('overdue');
    expect(reminderStatus(r({ dueKm: 15500 }), now, 15000).state).toBe('soon');
    expect(reminderStatus(r({ dueKm: 14000 }), now, 15000).state).toBe('overdue');
  });

  it('ranks the most urgent first and describes it', () => {
    const ranked = rankReminders(
      [r({ id: 'far', dueTs: now + 200 * DAY }), r({ id: 'near', dueTs: now + 3 * DAY })],
      now,
      null
    );
    expect(ranked[0].reminder.id).toBe('near');
    expect(describeDue(ranked[0])).toBe('in 3 days');
    expect(describeDue(reminderStatus(r({ dueTs: now - DAY }), now, null))).toBe('1 day overdue');
  });
});

describe('trips', () => {
  const base = new Date(2026, 9, 22, 9, 0).getTime();
  const t = (id: string, startTs: number, km: number, score: number | null): Trip => ({
    id,
    source: 'mock',
    startTs,
    endTs: startTs + 1800_000,
    distanceKm: km,
    driverScore: score,
    maxSpeedKmh: km * 2,
    avgSpeedKmh: 30,
    idleS: 60,
    drivingS: 1800,
    startOdometerKm: null,
    endOdometerKm: null,
    startFuelPct: null,
    endFuelPct: null,
    suddenBrakes: 1,
    suddenAccels: null,
    speedings: null,
    sharpTurns: null,
    start: { lat: 0, lon: 0 },
    end: { lat: 0, lon: 0 },
  });

  it('summarises with a distance-weighted score', () => {
    const s = summarizeTrips([t('a', base, 10, 90), t('b', base, 30, 70), t('c', base, 5, null)]);
    expect(s.count).toBe(3);
    expect(s.distanceKm).toBe(45);
    expect(s.avgScore).toBeCloseTo(75);
    expect(s.suddenBrakes).toBe(3);
  });

  it('groups by day, newest first', () => {
    const days = groupTripsByDay([t('a', base - DAY, 10, 80), t('b', base, 5, 80), t('c', base + 3600_000, 7, 80)]);
    expect(days).toHaveLength(2);
    expect(days[0].trips.map((x) => x.id)).toEqual(['c', 'b']);
    expect(days[0].distanceKm).toBe(12);
  });

  it('buckets daily distance for charts', () => {
    const series = dailyDistance([t('a', base, 10, 80), t('b', base - 2 * DAY, 4, 80)], base, 7);
    expect(series).toHaveLength(7);
    expect(series[6].km).toBe(10);
    expect(series[4].km).toBe(4);
  });

  it('charts this week Monday to Sunday, leaving out last week and future days', () => {
    // base is Thursday 22 Oct; Sunday 18 Oct belongs to last week.
    const series = weekDailyDistance([t('a', base, 10, 80), t('b', base - 4 * DAY, 99, 80), t('c', base - 3 * DAY, 3, 80)], base);
    expect(series).toHaveLength(7);
    expect(new Date(series[0].dayTs).getDay()).toBe(1);
    expect(new Date(series[6].dayTs).getDay()).toBe(0);
    expect(series.map((d) => d.km)).toEqual([3, 0, 0, 10, 0, 0, 0]);
  });

  it('starts weeks on Monday', () => {
    // 22 Oct 2026 is a Thursday → Monday 19 Oct
    expect(new Date(startOfWeek(base)).getDate()).toBe(19);
  });
});

describe('format', () => {
  it('formats durations and ages', () => {
    expect(formatDuration(42)).toBe('42 s');
    expect(formatDuration(65 * 60)).toBe('1 h 05 min');
    expect(formatAge(0, 4 * 60_000)).toBe('4 min ago');
    expect(formatAge(0, DAY + 1)).toBe('yesterday');
  });

  it('masks identifiers', () => {
    expect(maskId('MA3ABCDEFGH123456')).toBe('MA3••••••••••3456');
  });
});
