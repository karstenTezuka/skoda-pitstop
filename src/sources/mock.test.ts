import { vehicleInfo } from '@/domain/vehicle';

import { DEMO_CARS, generateMockData } from './mock';

describe('generateMockData', () => {
  const now = new Date(2026, 9, 22, 21, 0).getTime();

  it('is deterministic for a given time and seed', () => {
    expect(generateMockData(now)).toEqual(generateMockData(now));
  });

  it('produces plausible, internally consistent data', () => {
    const { snapshot, fills } = generateMockData(now);
    expect(snapshot.trips.length).toBeGreaterThan(80);
    expect(fills.length).toBeGreaterThan(0);
    for (const t of snapshot.trips) {
      expect(t.endTs).toBeGreaterThan(t.startTs);
      expect(t.endTs).toBeLessThanOrEqual(now);
      expect(t.endFuelPct!).toBeGreaterThan(0);
      expect(t.endFuelPct!).toBeLessThan(t.startFuelPct!);
    }
    const last = snapshot.trips[snapshot.trips.length - 1];
    expect(snapshot.telemetry.odometerKm).toBe(last.endOdometerKm);
    expect(snapshot.parking?.location).toEqual(last.end);
  });

  it("fills each demo car's own tank size", () => {
    const tank = vehicleInfo({ ...DEMO_CARS.taigun }).spec.tankL!; // 50 L, vs the Virtus's 45
    const virtus = generateMockData(now, 7, 'virtus').fills;
    const taigun = generateMockData(now, 7, 'taigun').fills;
    const most = (fills: { litres: number }[]) => Math.max(...fills.map((f) => f.litres));
    expect(most(taigun)).toBeGreaterThan(most(virtus));
    expect(most(taigun)).toBeLessThanOrEqual(tank);
  });
});
