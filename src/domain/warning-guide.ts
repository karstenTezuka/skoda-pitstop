/**
 * Plain-language guide to the dashboard warning lights common to Volkswagen petrol cars
 * General guidance only: exact lamps vary by variant and year, and
 * the owner's manual is the authority. Symbols are SF Symbols (Material Symbols on Android), not VW artwork.
 */
import type { IconName } from '@/ui/icon';

import type { LampId } from './warnings';

/** Same buckets as the official app: red = stop, amber = check soon, green/blue = information. */
export type WarningSeverity = 'critical' | 'caution' | 'normal';
export type LampColour = 'red' | 'yellow' | 'green' | 'blue';

export interface WarningGuideEntry {
  id: string;
  name: string;
  severity: WarningSeverity;
  colour: LampColour;
  symbol: IconName;
  meaning: string;
  action: string;
  /** Extra words people might search for. */
  keywords: string[];
  /** The live cluster lamp this matches, so the guide can say "on now". */
  lamp?: LampId;
}

export const WARNING_GUIDE: WarningGuideEntry[] = [
  // --- critical (red) ---
  {
    id: 'brake',
    name: 'Brake system',
    severity: 'critical',
    colour: 'red',
    symbol: 'exclamationmark.brakesignal',
    meaning: 'The parking brake is on, the brake fluid is low, or there is a fault in the brake system.',
    action: 'Release the parking brake. If the light stays on, stop somewhere safe and don’t drive on: check the brake fluid and have the brakes inspected.',
    keywords: ['handbrake', 'parking brake', 'brake fluid'],
  },
  {
    id: 'oil_pressure',
    name: 'Engine oil pressure',
    severity: 'critical',
    colour: 'red',
    symbol: 'oilcan.fill',
    meaning: 'Oil pressure is too low to protect the engine.',
    action: 'Stop and switch the engine off as soon as it is safe. Check the oil level; don’t drive until the cause is fixed, or the engine can be damaged.',
    keywords: ['oil can', 'oil'],
  },
  {
    id: 'coolant',
    name: 'Coolant temperature or level',
    severity: 'critical',
    colour: 'red',
    symbol: 'thermometer.high',
    meaning: 'The engine is overheating or the coolant level is low.',
    action: 'Stop safely and switch off. Let the engine cool before checking the coolant; never open the cap while hot. Get help if it comes back.',
    keywords: ['overheating', 'temperature', 'radiator', 'hot'],
    lamp: 'coolant',
  },
  {
    id: 'charging',
    name: 'Battery charging',
    severity: 'critical',
    colour: 'red',
    symbol: 'minus.plus.batteryblock.exclamationmark.fill',
    meaning: 'The battery isn’t being charged, usually an alternator or drive-belt problem.',
    action: 'Turn off what you don’t need (AC, music, heated items) and drive straight to a workshop. The car will stop once the battery runs flat.',
    keywords: ['alternator', 'battery', 'charge'],
    lamp: 'battery',
  },
  {
    id: 'airbag',
    name: 'Airbag fault',
    severity: 'critical',
    colour: 'red',
    symbol: 'figure.seated.side.airbag.on',
    meaning: 'A fault in the airbag or seat-belt tensioner system. The airbags may not deploy in a crash.',
    action: 'You can drive, but have it checked as soon as possible.',
    keywords: ['srs', 'airbag'],
  },
  {
    id: 'seatbelt',
    name: 'Seat belt reminder',
    severity: 'critical',
    colour: 'red',
    symbol: 'figure.seated.seatbelt',
    meaning: 'A front-seat occupant isn’t wearing a seat belt.',
    action: 'Fasten all seat belts.',
    keywords: ['belt'],
  },
  {
    id: 'steering_fault',
    name: 'Power steering failure',
    severity: 'critical',
    colour: 'red',
    symbol: 'steeringwheel.exclamationmark',
    meaning: 'Steering assistance has failed; the steering will feel very heavy.',
    action: 'Stop safely. Restart once; if the light stays on, get the car checked before driving further.',
    keywords: ['eps', 'steering'],
  },
  {
    id: 'door',
    name: 'Door or boot open',
    severity: 'critical',
    colour: 'red',
    symbol: 'car.side.front.open.fill',
    meaning: 'A door, the boot or the bonnet isn’t fully closed.',
    action: 'Stop and close it properly before driving on.',
    keywords: ['bonnet', 'trunk', 'boot', 'door'],
  },

  // --- caution (amber) ---
  {
    id: 'check_engine',
    name: 'Check engine',
    severity: 'caution',
    colour: 'yellow',
    symbol: 'engine.combustion.badge.exclamationmark',
    meaning: 'The engine computer has found a fault, often emissions related. Flashing means misfiring that can damage the catalytic converter.',
    action: 'Steady: get it checked soon. Flashing: ease off, avoid high revs and have it checked straight away.',
    keywords: ['mil', 'engine', 'emissions', 'malfunction'],
    lamp: 'engine',
  },
  {
    id: 'epc',
    name: 'EPC (engine management)',
    severity: 'caution',
    colour: 'yellow',
    symbol: 'bolt.car.fill',
    meaning: 'Electronic power control fault: the throttle or engine management has a problem and power may be reduced.',
    action: 'Drive gently to a workshop and have it checked.',
    keywords: ['epc', 'electronic power control', 'limp'],
  },
  {
    id: 'abs',
    name: 'ABS fault',
    severity: 'caution',
    colour: 'yellow',
    symbol: 'abs.brakesignal',
    meaning: 'The anti-lock braking system isn’t working. Normal braking still works, but the wheels can lock under hard braking.',
    action: 'Drive carefully, leave extra distance, and have it checked soon. If the red brake light is on too, stop.',
    keywords: ['abs', 'anti-lock'],
  },
  {
    id: 'esc',
    name: 'Stability control (ESC)',
    severity: 'caution',
    colour: 'yellow',
    symbol: 'car.rear.and.tire.marks',
    meaning: 'Flashing: ESC is working to stop a skid. Steady: ESC has a fault or is switched off.',
    action: 'Flashing: ease off and drive to the conditions. Steady: switch it back on if you turned it off; otherwise have it checked.',
    keywords: ['esp', 'esc', 'traction', 'skid'],
  },
  {
    id: 'esc_off',
    name: 'Stability control off',
    severity: 'caution',
    colour: 'yellow',
    symbol: 'car.rear.and.tire.marks.slash',
    meaning: 'Traction or stability control has been switched off.',
    action: 'Switch it back on unless you need it off (for example, rocking out of mud).',
    keywords: ['esp off', 'esc off', 'traction off'],
  },
  {
    id: 'tyre_pressure',
    name: 'Tyre pressure',
    severity: 'caution',
    colour: 'yellow',
    symbol: 'exclamationmark.tirepressure',
    meaning: 'One or more tyres has lost pressure, or there may be a puncture.',
    action: 'Reduce speed and check the tyres. Set pressures from the label on the door frame, then reset the tyre monitor.',
    keywords: ['tpms', 'tyre', 'tire', 'puncture'],
  },
  {
    id: 'low_fuel',
    name: 'Low fuel',
    severity: 'caution',
    colour: 'yellow',
    symbol: 'fuelpump.fill',
    meaning: 'The fuel is down to the reserve.',
    action: 'Refuel soon. Running the tank dry can damage the fuel pump.',
    keywords: ['fuel', 'petrol', 'reserve'],
    lamp: 'fuel',
  },
  {
    id: 'oil_level',
    name: 'Engine oil level low',
    severity: 'caution',
    colour: 'yellow',
    symbol: 'oilcan.and.thermometer',
    meaning: 'The oil level is low, or the oil sensor has a fault.',
    action: 'Check the dipstick and top up with the oil grade in your manual. Have it checked if it keeps coming on.',
    keywords: ['oil'],
  },
  {
    id: 'steering_reduced',
    name: 'Power steering reduced',
    severity: 'caution',
    colour: 'yellow',
    symbol: 'steeringwheel',
    meaning: 'Steering assistance is reduced; steering may feel heavier.',
    action: 'Drive carefully to a workshop and have it checked.',
    keywords: ['eps', 'steering'],
  },
  {
    id: 'washer',
    name: 'Washer fluid low',
    severity: 'caution',
    colour: 'yellow',
    symbol: 'windshield.front.and.fluid.and.spray',
    meaning: 'The windscreen washer reservoir is nearly empty.',
    action: 'Top up with washer fluid at the next stop.',
    keywords: ['washer', 'windscreen', 'windshield'],
  },
  {
    id: 'bulb',
    name: 'Bulb failure',
    severity: 'caution',
    colour: 'yellow',
    symbol: 'lightbulb.slash',
    meaning: 'An exterior light isn’t working.',
    action: 'Walk round the car to find which one and get it replaced.',
    keywords: ['bulb', 'lamp', 'light'],
  },
  // --- normal (information) ---
  {
    id: 'rear_fog',
    name: 'Rear fog light',
    severity: 'normal',
    colour: 'yellow',
    symbol: 'headlight.fog',
    meaning: 'The rear fog light is on.',
    action: 'Use it only in thick fog; it dazzles drivers behind you otherwise.',
    keywords: ['fog'],
  },

  {
    id: 'indicators',
    name: 'Turn indicators',
    severity: 'normal',
    colour: 'green',
    symbol: 'arrowtriangle.left.and.line.vertical.and.arrowtriangle.right',
    meaning: 'An indicator or the hazard lights are on. Flashing fast means a bulb has failed.',
    action: 'No action needed. If it flashes fast, replace the bulb on that side.',
    keywords: ['blinker', 'hazard', 'turn signal'],
  },
  {
    id: 'low_beam',
    name: 'Headlights on',
    severity: 'normal',
    colour: 'green',
    symbol: 'headlight.low.beam.fill',
    meaning: 'The dipped headlights are on.',
    action: 'No action needed.',
    keywords: ['headlight', 'dipped', 'low beam'],
  },
  {
    id: 'high_beam',
    name: 'High beam',
    severity: 'normal',
    colour: 'blue',
    symbol: 'headlight.high.beam.fill',
    meaning: 'Main (high) beam is on.',
    action: 'Dip it for oncoming traffic and when following another car.',
    keywords: ['main beam', 'high beam', 'brights'],
  },
  {
    id: 'front_fog',
    name: 'Front fog lights',
    severity: 'normal',
    colour: 'green',
    symbol: 'headlight.fog.fill',
    meaning: 'The front fog lights are on.',
    action: 'Switch them off when visibility is good.',
    keywords: ['fog'],
  },
  {
    id: 'cruise',
    name: 'Cruise control',
    severity: 'normal',
    colour: 'green',
    symbol: 'gauge.with.dots.needle.67percent',
    meaning: 'Cruise control is on and holding a set speed.',
    action: 'No action needed. Braking or pressing the clutch cancels it.',
    keywords: ['cruise', 'speed control'],
  },
];

export type WarningFilter = 'all' | WarningSeverity;

/** Entries matching the severity filter and a free-text search (name, meaning or keywords). */
export function searchWarnings(entries: WarningGuideEntry[], filter: WarningFilter, query: string): WarningGuideEntry[] {
  const q = query.trim().toLowerCase();
  return entries.filter(
    (e) =>
      (filter === 'all' || e.severity === filter) &&
      (q === '' || e.name.toLowerCase().includes(q) || e.meaning.toLowerCase().includes(q) || e.keywords.some((k) => k.includes(q)))
  );
}
