import { warningLamps } from './warnings';

const healthy = { engineOn: true, milOn: false, batteryV: 14.1, coolantC: 90, fuelPct: 40 };

describe('warningLamps', () => {
  it('keeps every lamp off for a healthy car', () => {
    expect(warningLamps(healthy).filter((l) => l.on)).toEqual([]);
  });

  it('lights each lamp from its reading', () => {
    const on = (input: Partial<typeof healthy>) =>
      warningLamps({ ...healthy, ...input })
        .filter((l) => l.on)
        .map((l) => l.id);
    expect(on({ milOn: true })).toEqual(['engine']);
    expect(on({ batteryV: 12.6 })).toEqual(['battery']);
    expect(on({ coolantC: 112 })).toEqual(['coolant']);
    expect(on({ fuelPct: 9 })).toEqual(['fuel']);
  });

  it('stays off when readings are missing', () => {
    const lamps = warningLamps({ engineOn: true, milOn: null, batteryV: null, coolantC: null, fuelPct: null });
    expect(lamps.some((l) => l.on)).toBe(false);
  });
});
