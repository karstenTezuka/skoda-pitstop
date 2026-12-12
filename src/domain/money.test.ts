import { formatPaise, paiseToRupees, rupeesToPaise } from './money';

describe('money', () => {
  it('converts rupees to integer paise without float drift', () => {
    expect(rupeesToPaise(102.95)).toBe(10295);
    expect(rupeesToPaise(0.1 + 0.2)).toBe(30);
  });

  it('round-trips paise to rupees', () => {
    expect(paiseToRupees(rupeesToPaise(4321.5))).toBe(4321.5);
  });

  it('rejects non-finite input', () => {
    expect(() => rupeesToPaise(Number.NaN)).toThrow(RangeError);
  });

  it('formats as Indian rupees', () => {
    expect(formatPaise(12345678)).toContain('1,23,456.78');
  });
});
