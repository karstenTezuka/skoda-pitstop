import { SymbolView, type AndroidSymbol, type SFSymbol, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';

/**
 * Every icon the app uses: its SF Symbol name (iOS) → the closest Material
 * Symbol (Android). expo-symbols draws nothing on Android for a bare SF name,
 * so screens use <Icon> instead of SymbolView. Add new icons here; the type
 * checker then makes sure Android has a match for every one.
 */
export const ICONS = {
  'abs.brakesignal': 'do_not_step',
  'antenna.radiowaves.left.and.right': 'signal_cellular_alt',
  'antenna.radiowaves.left.and.right.slash': 'signal_disconnected',
  'door.left.hand.closed': 'sensor_door',
  'door.left.hand.open': 'door_open',
  'fan.fill': 'mode_fan',
  'lock.shield.fill': 'security',
  'aqi.medium': 'air',
  'arrow.down.right.and.arrow.up.left': 'close_fullscreen',
  'arrow.left.arrow.right': 'swap_horiz',
  'arrow.triangle.branch': 'fork_right',
  'arrow.triangle.turn.up.right.diamond.fill': 'directions',
  'arrow.turn.up.right': 'turn_right',
  'arrow.up.left.and.arrow.down.right': 'open_in_full',
  'arrowtriangle.left.and.line.vertical.and.arrowtriangle.right': 'swap_horizontal_circle',
  'bag.fill': 'shopping_bag',
  'bell': 'notifications',
  'bell.badge': 'notifications_unread',
  'bell.badge.fill': 'notifications_unread',
  'bell.fill': 'notifications',
  'bell.slash.fill': 'notifications_off',
  'bolt.car.fill': 'electric_car',
  'burst.fill': 'emergency',
  'calendar': 'calendar_month',
  'car': 'directions_car',
  'car.fill': 'directions_car',
  'car.rear.and.tire.marks': 'tire_repair',
  'car.rear.and.tire.marks.slash': 'tire_repair',
  'car.side.front.open.fill': 'car_crash',
  'chart.bar.fill': 'bar_chart',
  'chart.xyaxis.line': 'show_chart',
  'checkmark.circle.fill': 'check_circle',
  'checkmark.shield.fill': 'verified_user',
  'chevron.down': 'expand_more',
  'chevron.left': 'chevron_left',
  'chevron.right': 'chevron_right',
  'chevron.up': 'expand_less',
  'circle': 'radio_button_unchecked',
  'clock.badge.exclamationmark': 'schedule',
  'dot.radiowaves.left.and.right': 'sensors',
  'drop.fill': 'water_drop',
  'ellipsis.circle.fill': 'more_horiz',
  'engine.combustion.badge.exclamationmark': 'car_repair',
  'engine.combustion.fill': 'settings',
  'exclamationmark.brakesignal': 'warning',
  'exclamationmark.circle.fill': 'error',
  'exclamationmark.octagon.fill': 'report',
  'exclamationmark.tirepressure': 'tire_repair',
  'exclamationmark.triangle.fill': 'warning',
  'figure.seated.seatbelt': 'airline_seat_recline_normal',
  'figure.seated.side.airbag.on': 'airline_seat_recline_extra',
  'figure.walk': 'directions_walk',
  'flag.fill': 'flag',
  'fuelpump.circle.fill': 'local_gas_station',
  'fuelpump.fill': 'local_gas_station',
  'gauge.with.dots.needle.100percent': 'speed',
  'gauge.with.dots.needle.67percent': 'speed',
  'hammer.fill': 'build',
  'hare.fill': 'bolt',
  'headlight.fog': 'foggy',
  'headlight.fog.fill': 'foggy',
  'headlight.high.beam.fill': 'highlight',
  'headlight.low.beam.fill': 'highlight',
  'hourglass': 'hourglass_empty',
  'indianrupeesign.circle.fill': 'currency_rupee',
  'info.circle.fill': 'info',
  'leaf.fill': 'eco',
  'lightbulb.slash': 'lightbulb',
  'location': 'near_me',
  'location.fill': 'near_me',
  'magnifyingglass': 'search',
  'map.fill': 'map',
  'mappin': 'location_on',
  'mappin.and.ellipse': 'location_on',
  'minus.plus.batteryblock.exclamationmark.fill': 'battery_alert',
  'minus.plus.batteryblock.fill': 'battery_full',
  'oilcan.and.thermometer': 'oil_barrel',
  'oilcan.fill': 'oil_barrel',
  'paintpalette.fill': 'palette',
  'parkingsign': 'local_parking',
  'parkingsign.circle.fill': 'local_parking',
  'person.crop.circle.badge.plus': 'person_add',
  'plus': 'add',
  'plus.circle.fill': 'add_circle',
  'point.topleft.down.to.point.bottomright.curvepath': 'route',
  'rectangle.portrait.and.arrow.right': 'logout',
  'repeat': 'repeat',
  'road.lanes': 'road',
  'seal.fill': 'verified',
  'sparkles': 'auto_awesome',
  'speedometer': 'speed',
  'square.and.arrow.up': 'share',
  'steeringwheel': 'trip_origin',
  'steeringwheel.exclamationmark': 'error',
  'stethoscope': 'medical_services',
  'thermometer.high': 'thermostat',
  'thermometer.medium': 'thermostat',
  'trash': 'delete',
  'trophy.fill': 'emoji_events',
  'windshield.front.and.fluid.and.spray': 'water_drop',
  'wrench.and.screwdriver': 'build',
  'wrench.and.screwdriver.fill': 'build',
} as const satisfies Partial<Record<SFSymbol, AndroidSymbol>>;

export type IconName = keyof typeof ICONS;

interface IconProps {
  name: IconName;
  size?: number;
  tintColor?: ColorValue;
  /** iOS only; Android uses the regular Material weight. */
  weight?: Extract<SymbolViewProps['weight'], string>;
  style?: StyleProp<ViewStyle>;
}

/** An SF Symbol on iOS, the matching Material Symbol on Android. */
export function Icon({ name, size, tintColor, weight, style }: IconProps) {
  return (
    <SymbolView
      name={{ ios: name, android: ICONS[name], web: ICONS[name] }}
      size={size}
      tintColor={tintColor}
      weight={weight}
      style={style}
    />
  );
}
