import { migrateSettings } from './settings-store';

describe('settings migration', () => {
  it('keeps the owner’s choices and converts the old alert marker', () => {
    const v1 = { demoMode: false, privacyMode: true, tankL: 45, alertMarker: { baselineTs: 123, seenIds: ['a', 'b'] } };
    const v2 = migrateSettings(v1, 1);
    expect(v2.demoMode).toBe(false);
    expect(v2.privacyMode).toBe(true);
    expect(v2.alertMarker).toEqual({ baselineTs: 123, seen: {} });
  });

  it('copes with nothing stored', () => {
    expect(migrateSettings(undefined, 0)).toEqual({});
  });
});
