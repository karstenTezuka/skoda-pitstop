import { DEMO_DRIVE_LOOP_MS, demoDriveSample } from './demo-drive';

describe('demoDriveSample', () => {
  it('idles at a standstill at the start of the loop', () => {
    const s = demoDriveSample(1_000);
    expect(s.speedKmh).toBe(0);
    expect(s.gear).toBe(0);
    expect(s.rpm).toBeGreaterThan(700);
    expect(s.rpm).toBeLessThan(950);
  });

  it('loops', () => {
    expect(demoDriveSample(12_345)).toEqual(demoDriveSample(12_345 + DEMO_DRIVE_LOOP_MS));
  });

  it('stays within the dial ranges and reaches the red zone once', () => {
    let maxRpm = 0;
    let maxSpeed = 0;
    for (let t = 0; t < DEMO_DRIVE_LOOP_MS; t += 250) {
      const s = demoDriveSample(t);
      maxRpm = Math.max(maxRpm, s.rpm);
      maxSpeed = Math.max(maxSpeed, s.speedKmh);
      expect(s.rpm).toBeLessThan(7_000);
      expect(s.engineLoadPct).toBeGreaterThanOrEqual(0);
    }
    expect(maxRpm).toBeGreaterThan(5_500);
    expect(maxSpeed).toBeGreaterThanOrEqual(120);
    expect(maxSpeed).toBeLessThan(200);
  });
});
