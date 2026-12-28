import { carLook, paintColour } from './car-art';

describe('paintColour', () => {
  it('maps Skoda India paint names', () => {
    expect(paintColour('Lava Blue')).toBe('#1D4A8A');
    expect(paintColour('Tornado Red')).toBe('#C41E2A');
    expect(paintColour('Cherry Red')).toBe('#8E1B24');
    expect(paintColour('Candy White')).toBe('#ECEEF0');
    expect(paintColour('Shimla Green')).toBe('#66755A');
    expect(paintColour('Arctic Silver')).toBe('#CDD1D5');
    expect(paintColour('Brilliant Silver')).toBe('#B8BDC3');
    expect(paintColour('')).toBe('#7A8088');
  });
});

describe('carLook', () => {
  it('reads dual-tone names as body colour plus a black roof', () => {
    expect(carLook('Candy White with Black Roof')).toEqual({ paint: '#ECEEF0', roof: '#141518' });
    expect(carLook('Cherry Red / Black Roof')).toEqual({ paint: '#8E1B24', roof: '#141518' });
    expect(carLook('Dual Tone Brilliant Silver')).toEqual({ paint: '#B8BDC3', roof: '#141518' });
  });

  it('keeps plain black and single-tone paint without a roof', () => {
    expect(carLook('Deep Black')).toEqual({ paint: '#141518', roof: null });
    expect(carLook('Lava Blue')).toEqual({ paint: '#1D4A8A', roof: null });
  });
});
