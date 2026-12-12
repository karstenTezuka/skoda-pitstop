import { searchWarnings, WARNING_GUIDE } from './warning-guide';

describe('warning guide', () => {
  it('has unique ids and a meaning and action for every light', () => {
    expect(new Set(WARNING_GUIDE.map((e) => e.id)).size).toBe(WARNING_GUIDE.length);
    for (const e of WARNING_GUIDE) {
      expect(e.meaning.length).toBeGreaterThan(10);
      expect(e.action.length).toBeGreaterThan(5);
    }
  });

  it('keeps red lights critical', () => {
    expect(WARNING_GUIDE.filter((e) => e.colour === 'red').every((e) => e.severity === 'critical')).toBe(true);
  });

  it('links every live cluster lamp', () => {
    const lamps = WARNING_GUIDE.map((e) => e.lamp).filter(Boolean).sort();
    expect(lamps).toEqual(['battery', 'coolant', 'engine', 'fuel']);
  });

  it('filters by severity and searches names and keywords', () => {
    expect(searchWarnings(WARNING_GUIDE, 'critical', '').every((e) => e.severity === 'critical')).toBe(true);
    expect(searchWarnings(WARNING_GUIDE, 'all', 'tpms').map((e) => e.id)).toEqual(['tyre_pressure']);
    expect(searchWarnings(WARNING_GUIDE, 'all', 'Oil').map((e) => e.id)).toEqual(['oil_pressure', 'oil_level']);
    expect(searchWarnings(WARNING_GUIDE, 'normal', 'oil')).toEqual([]);
  });
});
