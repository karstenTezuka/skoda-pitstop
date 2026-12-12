import { batteryStatus } from './battery';

/** Above this the coolant is running hot (normal is ~85–100 °C). */
export const COOLANT_HOT_C = 108;
export const FUEL_LOW_PCT = 15;

export type LampId = 'engine' | 'battery' | 'coolant' | 'fuel';

export interface WarningLamp {
  id: LampId;
  label: string;
  on: boolean;
  /** 'critical' lamps are red, 'warn' amber. */
  severity: 'warn' | 'critical';
}

export interface WarningInput {
  engineOn: boolean;
  milOn: boolean | null;
  batteryV: number | null;
  coolantC: number | null;
  fuelPct: number | null;
}

/** The cluster's warning lamps, each lit only from a real reading. */
export function warningLamps(t: WarningInput): WarningLamp[] {
  const battery = t.batteryV != null ? batteryStatus(t.batteryV, t.engineOn) : null;
  return [
    { id: 'engine', label: 'Check engine', on: t.milOn === true, severity: 'warn' },
    {
      id: 'battery',
      label: battery && battery.severity !== 'ok' ? battery.label : 'Battery',
      on: battery != null && battery.severity !== 'ok',
      severity: battery?.severity === 'critical' ? 'critical' : 'warn',
    },
    { id: 'coolant', label: 'Engine hot', on: t.coolantC != null && t.coolantC >= COOLANT_HOT_C, severity: 'critical' },
    { id: 'fuel', label: 'Low fuel', on: t.fuelPct != null && t.fuelPct < FUEL_LOW_PCT, severity: 'warn' },
  ];
}
