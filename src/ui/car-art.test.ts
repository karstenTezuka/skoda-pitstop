import { paintColour } from './car-art';

describe('paintColour', () => {
  it('maps account colour names to a paint, grey when unknown', () => {
    expect(paintColour('Lava Blue')).toBe('#1D4A8A');
    expect(paintColour('Tornado Red')).toBe('#B3202A');
    expect(paintColour('Candy White')).toBe('#E9ECEF');
    expect(paintColour('')).toBe('#7A8088');
  });
});
