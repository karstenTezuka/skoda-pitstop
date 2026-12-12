import { demoDriveSample, DEMO_DRIVE_LOOP_MS } from './demo-drive';
import { estimateGear } from './gear';

describe('estimateGear', () => {
  it('reads each gear from its ratio', () => {
    expect(estimateGear(16, 2000)).toBe(1);
    expect(estimateGear(44, 2000)).toBe(3);
    expect(estimateGear(86, 2000)).toBe(6);
  });

  it('is neutral when stationary at idle', () => {
    expect(estimateGear(0, 820)).toBe('N');
  });

  it('gives up between gears or without data', () => {
    expect(estimateGear(36, 2000)).toBeNull(); // 18 km/h per 1,000: between 2nd and 3rd
    expect(estimateGear(60, 1000)).toBeNull();
    expect(estimateGear(null, 2000)).toBeNull();
    expect(estimateGear(0, 3000)).toBeNull();
  });

  it('gives no estimate when the car’s ratios are unknown (automatics, other engines)', () => {
    expect(estimateGear(44, 2000, null)).toBeNull();
    expect(estimateGear(0, 820, [])).toBeNull();
  });

  it('matches the gear the demo drive is in', () => {
    for (let t = 0; t < DEMO_DRIVE_LOOP_MS; t += 500) {
      const s = demoDriveSample(t);
      // Below ~10 km/h the demo holds the revs up off idle, so skip pulling away.
      if (s.gear > 0 && s.speedKmh >= 10) expect(estimateGear(s.speedKmh, s.rpm)).toBe(s.gear);
    }
  });
});
