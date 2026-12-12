import { arcPath, fractionOf, pointAt, sweepLength, ticks } from './gauge-geometry';

describe('gauge geometry', () => {
  it('clamps the fraction to the range', () => {
    expect(fractionOf(100, 0, 200)).toBe(0.5);
    expect(fractionOf(-5, 0, 200)).toBe(0);
    expect(fractionOf(250, 0, 200)).toBe(1);
    expect(fractionOf(5, 10, 10)).toBe(0);
  });

  it('starts bottom-left, peaks at the top and ends bottom-right', () => {
    const start = pointAt(100, 50, 0);
    const mid = pointAt(100, 50, 0.5);
    const end = pointAt(100, 50, 1);
    expect(start.x).toBeLessThan(100);
    expect(start.y).toBeGreaterThan(100);
    expect(mid.x).toBeCloseTo(100);
    expect(mid.y).toBeCloseTo(50);
    expect(end.x).toBeGreaterThan(100);
    expect(end.y).toBeCloseTo(start.y);
  });

  it('uses the large-arc flag only for arcs over 180°', () => {
    expect(arcPath(100, 50, 0, 1)).toContain(' 0 1 1 ');
    expect(arcPath(100, 50, 0.8, 1)).toContain(' 0 0 1 ');
  });

  it('measures three quarters of the circumference', () => {
    expect(sweepLength(10)).toBeCloseTo(15 * Math.PI);
  });

  it('marks major ticks', () => {
    const t = ticks(0, 200, 20, 40);
    expect(t).toHaveLength(11);
    expect(t.filter((x) => x.major)).toHaveLength(6);
    expect(t[1]).toEqual({ t: 0.1, major: false });
  });
});
