import type { IconName } from './icon';

import type { CarEventType } from '@/model/types';

import type { ColorName } from './theme';

/** Plain SF Symbol names (not the per-platform object form), so map markers can use them too. */
export const EVENT_META: Record<CarEventType, { label: string; icon: IconName; color: ColorName }> = {
  engine_on: { label: 'Engine on', icon: 'engine.combustion.fill', color: 'green' },
  engine_off: { label: 'Engine off', icon: 'parkingsign', color: 'gray' },
  sudden_brake: { label: 'Sudden brake', icon: 'exclamationmark.octagon.fill', color: 'red' },
  sudden_accel: { label: 'Sudden acceleration', icon: 'hare.fill', color: 'orange' },
  speeding: { label: 'Speeding', icon: 'gauge.with.dots.needle.100percent', color: 'pink' },
  sharp_turn: { label: 'Sharp turn', icon: 'arrow.turn.up.right', color: 'purple' },
  idle: { label: 'Idling', icon: 'hourglass', color: 'yellow' },
  low_fuel: { label: 'Low fuel', icon: 'fuelpump.fill', color: 'orange' },
  low_battery: { label: 'Low battery', icon: 'minus.plus.batteryblock.fill', color: 'red' },
  tow: { label: 'Towing', icon: 'exclamationmark.triangle.fill', color: 'red' },
  impact: { label: 'Impact', icon: 'burst.fill', color: 'red' },
  dongle_removed: { label: 'Device removed', icon: 'antenna.radiowaves.left.and.right.slash', color: 'red' },
  geofence: { label: 'Geofence', icon: 'mappin.and.ellipse', color: 'blue' },
  timefence: { label: 'Time fence', icon: 'clock.badge.exclamationmark', color: 'indigo' },
  route_deviation: { label: 'Route deviation', icon: 'arrow.triangle.branch', color: 'teal' },
  maintenance: { label: 'Maintenance', icon: 'wrench.and.screwdriver.fill', color: 'blue' },
  insurance: { label: 'Insurance', icon: 'checkmark.shield.fill', color: 'indigo' },
  alarm: { label: 'Other alert', icon: 'bell.fill', color: 'gray' },
};
