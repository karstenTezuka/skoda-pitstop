import { lengthMismatch, pickRoute, polylineKm, simplify, straightRoute } from './route';

const A = { lat: 13.0, lon: 77.5 };
const B = { lat: 13.2, lon: 77.6 };

describe('pickRoute', () => {
  const options = [
    { distanceKm: 28, points: [A, B] },
    { distanceKm: 32.5, points: [A, B] },
    { distanceKm: 40, points: [A, B] },
  ];

  it('keeps the alternative closest to the distance the car logged', () => {
    expect(pickRoute(options, 32.2)?.distanceKm).toBe(32.5);
    expect(pickRoute(options, 27)?.distanceKm).toBe(28);
  });

  it("falls back to Apple's first route without a logged distance", () => {
    expect(pickRoute(options, null)?.distanceKm).toBe(28);
    expect(pickRoute(options, 0)?.distanceKm).toBe(28);
    expect(pickRoute([], 10)).toBeNull();
  });

  it('measures the mismatch as a fraction', () => {
    expect(lengthMismatch(33, 30)).toBeCloseTo(0.1);
    expect(lengthMismatch(5, 0)).toBe(0);
  });
});

describe('simplify', () => {
  it('drops points on a straight line and keeps corners', () => {
    const line = [A, { lat: 13.05, lon: 77.525 }, { lat: 13.1, lon: 77.55 }, { lat: 13.1, lon: 77.65 }];
    expect(simplify(line, 0.01)).toEqual([A, { lat: 13.1, lon: 77.55 }, { lat: 13.1, lon: 77.65 }]);
  });

  it('leaves short lines alone', () => {
    expect(simplify([A, B])).toEqual([A, B]);
  });
});

describe('lengths', () => {
  it('sums a polyline and builds the straight fallback', () => {
    expect(polylineKm([A, B])).toBeCloseTo(24.4, 0);
    expect(straightRoute('t1', A, B, 5)).toMatchObject({ tripId: 't1', kind: 'straight', points: [A, B], fetchedTs: 5 });
  });
});
