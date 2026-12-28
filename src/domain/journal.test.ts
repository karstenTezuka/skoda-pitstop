import { buildJournal, daySummary, tripNarrative } from './journal';
import type { Alert } from './alerts';
import type { ParkedSpot } from './parking';
import type { Trip } from '@/model/types';

const H = 3600_000;
const base = new Date(2026, 11, 20, 0, 0, 0).getTime();
const trip = (id: string, startTs: number, km: number, extra: Partial<Trip> = {}) =>
  ({ id, startTs, endTs: startTs + H, distanceKm: km, suddenBrakes: 0, suddenAccels: 0, speedings: 0, sharpTurns: 0, ...extra }) as Trip;
const spot = (id: string, since: number) => ({ id, since, until: null, location: { lat: 1, lon: 1 } }) as ParkedSpot;
const alert = (id: string, ts: number, type: Alert['type'] = 'speeding') => ({ id, ts, type, title: 't', origin: 'cloud' }) as Alert;

describe('buildJournal', () => {
  const input = {
    trips: [trip('a', base + 9 * H, 20), trip('b', base + 13 * H, 41), trip('old', base - 5 * 24 * H, 5)],
    spots: [spot('p1', base + 10 * H)],
    alerts: [alert('x', base + 11 * H), alert('on', base + 12 * H, 'engine_on')],
    from: base - 24 * H,
    to: base + 24 * H,
    filter: 'all' as const,
  };

  it('merges trips and parking newest first, leaves alerts out of All, drops out-of-range items', () => {
    const days = buildJournal(input);
    expect(days).toHaveLength(1);
    expect(days[0].items.map((i) => i.id)).toEqual(['trip:b', 'park:p1', 'trip:a']);
    expect(days[0]).toMatchObject({ trips: 2, distanceKm: 61, parkings: 1, alerts: 0 });
  });

  it('filters by kind', () => {
    expect(buildJournal({ ...input, filter: 'parking' })[0].items).toHaveLength(1);
    expect(buildJournal({ ...input, filter: 'alerts' })[0].items.map((i) => i.id)).toEqual(['alert:x']);
  });

  it('summarises a day', () => {
    expect(daySummary(buildJournal(input)[0])).toBe('61 km · 2 trips');
    expect(daySummary(buildJournal({ ...input, filter: 'parking' })[0])).toBe('1 stop');
  });
});

describe('tripNarrative', () => {
  it('uses only the trip numbers', () => {
    expect(tripNarrative(trip('a', 0, 61.2, { suddenBrakes: 2 }), '1 h 32 min')).toBe('You drove 61 km in 1 h 32 min, with 2 sudden brakes.');
    expect(tripNarrative(trip('a', 0, 4.26), '9 min')).toBe('You drove 4.3 km in 9 min, with no driving events.');
    expect(tripNarrative(trip('a', 0, 30, { suddenBrakes: 1, speedings: 3 }), '40 min')).toContain('1 sudden brake and 3 speeding events');
  });
});
