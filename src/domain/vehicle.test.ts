import { findModel, GENERIC_MODEL, parseEngine, parseTransmission, RATIOS_1_0_TSI_6MT, vehicleInfo } from './vehicle';

const blank = { model: '', variant: '', engine: '', gearbox: '', colour: '' };

describe('findModel', () => {
  it('recognises models in VW’s strings, whatever the case or punctuation', () => {
    expect(findModel('VIRTUS').key).toBe('virtus');
    expect(findModel('', 'Taigun Topline 1.0 TSI AT').key).toBe('taigun');
    expect(findModel('T-ROC').key).toBe('t-roc');
    expect(findModel('Tiguan Allspace').body).toBe('suvLarge');
    expect(findModel('Polo GT TSI').body).toBe('hatchback');
  });

  it('falls back to a generic sedan', () => {
    expect(findModel('Some Future Model')).toBe(GENERIC_MODEL);
  });
});

describe('parseEngine / parseTransmission', () => {
  it('reads engine and gearbox codes', () => {
    expect(parseEngine('Virtus GT Plus 1.5tsi DSG')).toBe('1.5 TSI');
    expect(parseEngine('Highline')).toBe('');
    expect(parseTransmission('Virtus GT Line MQ')).toBe('manual');
    expect(parseTransmission('Taigun Topline AQ')).toBe('automatic');
    expect(parseTransmission('Taigun GT Plus DSG')).toBe('dsg');
    expect(parseTransmission('Topline 1.0 TSI AT')).toBe('automatic');
    expect(parseTransmission('6-speed manual')).toBe('manual');
    expect(parseTransmission('Highline')).toBeNull();
  });
});

describe('vehicleInfo', () => {
  it('derives everything for a Virtus GT Line MQ', () => {
    const v = vehicleInfo({ ...blank, model: 'Virtus', variant: 'Virtus GT Line MQ', colour: 'Rising Blue' });
    expect(v).toMatchObject({
      displayName: 'Virtus',
      trim: 'GT Line',
      engine: '1.0 TSI',
      transmission: 'manual',
      gearbox: 'Manual',
      redlineRpm: 6000,
    });
    expect(v.gearRatios).toBe(RATIOS_1_0_TSI_6MT);
  });

  it('hides the gear estimate where ratios are unknown', () => {
    expect(vehicleInfo({ ...blank, model: 'Taigun', variant: 'GT Plus DSG' }).gearRatios).toBeNull();
    expect(vehicleInfo({ ...blank, model: 'Taigun', variant: 'GT Plus DSG' }).engine).toBe('1.5 TSI');
    expect(vehicleInfo({ ...blank, model: 'Tiguan' })).toMatchObject({ engine: '2.0 TSI', redlineRpm: 6500, gearRatios: null });
  });

  it('keeps explicit profile values over derived ones', () => {
    const v = vehicleInfo({ model: 'Virtus', variant: 'Highline', engine: '1.0 TSI', gearbox: '6-speed manual', colour: '' });
    expect(v.gearbox).toBe('6-speed manual');
    expect(v.gearRatios).toBe(RATIOS_1_0_TSI_6MT);
  });

  it('works for unknown models and missing profiles', () => {
    expect(vehicleInfo({ ...blank, model: 'ID. 4' }).displayName).toBe('Id. 4');
    expect(vehicleInfo({ ...blank, model: 'Volkswagen' }).displayName).toBe('My car');
    expect(vehicleInfo(null).displayName).toBe('My car');
  });
});
