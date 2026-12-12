import type { Expense, FuelFill, Trip } from '@/model/types';

import { csvField, logbookCsv, tripsCsv } from './export';

const trip: Trip = {
  id: 't1',
  source: 'cloud',
  startTs: new Date(2026, 9, 23, 21, 10).getTime(),
  endTs: new Date(2026, 9, 23, 21, 47).getTime(),
  distanceKm: 32.24,
  driverScore: 85,
  maxSpeedKmh: 105,
  avgSpeedKmh: 61,
  idleS: 120,
  drivingS: 2100,
  startOdometerKm: null,
  endOdometerKm: null,
  startFuelPct: null,
  endFuelPct: null,
  suddenBrakes: 0,
  suddenAccels: null,
  speedings: null,
  sharpTurns: null,
  start: { lat: 13.00, lon: 77.61, label: 'Indiranagar, Bengaluru' },
  end: { lat: 13.21, lon: 77.63, label: 'HSR Layout, Bengaluru' },
};

describe('csv', () => {
  it('quotes only fields that need it', () => {
    expect(csvField('plain')).toBe('plain');
    expect(csvField('a, b')).toBe('"a, b"');
    expect(csvField('say "hi"')).toBe('"say ""hi"""');
    expect(csvField(null)).toBe('');
  });

  it('exports trips with purpose and place names, never coordinates', () => {
    const csv = tripsCsv([trip], { t1: 'business' }, () => 21330);
    const [header, line] = csv.split('\n');
    expect(header).toBe('date,start_time,end_time,purpose,from,to,distance_km,duration_min,driver_score,est_fuel_cost_inr');
    expect(line).toBe('2026-10-23,21:10,21:47,business,"Indiranagar, Bengaluru","HSR Layout, Bengaluru",32.2,37,85,213.30');
    expect(csv).not.toContain('13.00');
  });

  it('exports fill-ups and expenses oldest first', () => {
    const fills: FuelFill[] = [{ id: 'f', ts: new Date(2026, 9, 2, 9, 0).getTime(), litres: 30.5, amountPaise: 289_140, odometerKm: 23_100, full: true, station: 'HP' }];
    const expenses: Expense[] = [{ id: 'e', ts: new Date(2026, 9, 1, 18, 5).getTime(), category: 'toll', amountPaise: 13_500, note: 'Highway, return' }];
    expect(logbookCsv(fills, expenses).split('\n')).toEqual([
      'date,time,category,amount_inr,litres,odometer_km,full_tank,note',
      '2026-10-01,18:05,toll,135.00,,,,"Highway, return"',
      '2026-10-02,09:00,fuel,2891.40,30.50,23100,yes,HP',
    ]);
  });
});
