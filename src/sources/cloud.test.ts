import { tripWindowStart } from './cloud';

jest.mock('@/cloud/provider', () => ({ vwClient: jest.fn() }));
jest.mock('@/db/database', () => ({ latestStoredTripEnd: jest.fn() }));

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1_800_000_000_000;

describe('tripWindowStart', () => {
  it('pulls the full 90 days with no stored history', () => {
    expect(tripWindowStart(NOW, null, NOW - 1000)).toBe(NOW - 90 * DAY);
  });

  it('pulls the full 90 days once a day', () => {
    expect(tripWindowStart(NOW, NOW - DAY, NOW - 2 * DAY)).toBe(NOW - 90 * DAY);
  });

  it('otherwise re-reads only a few days before the newest stored trip', () => {
    expect(tripWindowStart(NOW, NOW - 2 * 60 * 60 * 1000, NOW - 60 * 1000)).toBe(NOW - 2 * 60 * 60 * 1000 - 3 * DAY);
  });

  it('never reaches further back than the full window', () => {
    expect(tripWindowStart(NOW, NOW - 200 * DAY, NOW - 60 * 1000)).toBe(NOW - 90 * DAY);
  });
});
