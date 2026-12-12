import { Linking, Platform } from 'react-native';

import type { GeoPoint } from '@/model/types';

/** Hands off to Apple Maps (iOS) or the default maps app (Android). */
export function openDirections(point: GeoPoint, mode: 'walking' | 'driving' = 'walking') {
  const flag = mode === 'walking' ? 'w' : 'd';
  const url =
    Platform.OS === 'ios'
      ? `maps://?daddr=${point.lat},${point.lon}&dirflg=${flag}`
      : `geo:${point.lat},${point.lon}?q=${point.lat},${point.lon}`;
  Linking.openURL(url);
}

/** Shows a single point in Apple Maps (iOS) or the default maps app. */
export function openPlace(point: GeoPoint) {
  const url = Platform.OS === 'ios' ? `maps://?q=${point.lat},${point.lon}` : `geo:${point.lat},${point.lon}?q=${point.lat},${point.lon}`;
  Linking.openURL(url);
}

/** Opens a route between two points in Apple Maps. */
export function openRoute(from: GeoPoint, to: GeoPoint) {
  const url =
    Platform.OS === 'ios'
      ? `maps://?saddr=${from.lat},${from.lon}&daddr=${to.lat},${to.lon}&dirflg=d`
      : `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lon}&destination=${to.lat},${to.lon}`;
  Linking.openURL(url);
}
