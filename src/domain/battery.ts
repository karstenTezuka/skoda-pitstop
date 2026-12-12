/**
 * 12 V lead-acid battery bands. With the engine off the voltage reflects charge;
 * with it running it reflects the alternator.
 */
export type BatteryLevel = 'good' | 'fair' | 'low' | 'charging' | 'overcharging' | 'undercharging';

export interface BatteryStatus {
  level: BatteryLevel;
  label: string;
  severity: 'ok' | 'warn' | 'critical';
}

export function batteryStatus(volts: number, engineOn: boolean): BatteryStatus {
  if (engineOn) {
    if (volts > 14.8) return { level: 'overcharging', label: 'Overcharging', severity: 'critical' };
    if (volts >= 13.5) return { level: 'charging', label: 'Charging normally', severity: 'ok' };
    return { level: 'undercharging', label: 'Not charging well', severity: 'warn' };
  }
  if (volts >= 12.4) return { level: 'good', label: 'Healthy', severity: 'ok' };
  if (volts >= 12.2) return { level: 'fair', label: 'Fair', severity: 'warn' };
  return { level: 'low', label: 'Low — may not start', severity: 'critical' };
}
