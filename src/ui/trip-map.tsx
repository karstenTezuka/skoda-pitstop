import { StyleSheet, View } from 'react-native';

import type { CarEvent, GeoPoint, Place } from '@/model/types';

import { EVENT_META } from './event-meta';
import { MAPS_AVAILABLE, MapView } from './map-view';

import { AppText } from './text';
import { radius, useTheme } from './theme';

export interface TripMapProps {
  start: Place;
  end: Place;
  /** Events with a location, shown as pins along the route. */
  pins?: CarEvent[];
  /** Road route to draw instead of the straight start→end line. */
  route?: GeoPoint[];
  height?: number;
}

function hasCoords(p: GeoPoint): boolean {
  return p.lat !== 0 || p.lon !== 0;
}

/** Typical map size on a phone, points; the map is full width and `height` tall. */
const MAP_WIDTH_PT = 360;
/** Breathing room around the route so pins aren't on the edge. */
const PADDING = 1.35;

/**
 * Centre and zoom that fit every point: web-Mercator zoom z shows 360° across
 * 256·2^z points, so solve for z on each axis and keep the tighter one.
 */
function cameraOf(points: GeoPoint[], heightPt: number) {
  const lats = points.map((p) => p.lat);
  const lons = points.map((p) => p.lon);
  const [minLat, maxLat, minLon, maxLon] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)];
  const midLat = (minLat + maxLat) / 2;
  const midLon = (minLon + maxLon) / 2;
  // A degree of latitude spans more map than a degree of longitude away from the equator.
  const latSpan = Math.max(maxLat - minLat, 0.004) / Math.cos((midLat * Math.PI) / 180);
  const lonSpan = Math.max(maxLon - minLon, 0.004);
  const fit = (span: number, pt: number) => Math.log2((360 * pt) / (256 * span * PADDING));
  const zoom = Math.max(4, Math.min(16, Math.min(fit(latSpan, heightPt), fit(lonSpan, MAP_WIDTH_PT))));
  return { center: { lat: midLat, lon: midLon }, zoom };
}

/**
 * Shows the trip's start and end on the map (Apple Maps on iOS, Google Maps on Android), joined by the estimated road
 * route when there is one (VW's API records only those two points), else a
 * straight line. Needs a native build; in Expo Go it renders a placeholder.
 */
export function TripMap({ start, end, pins = [], route, height = 200 }: TripMapProps) {
  const theme = useTheme();

  if (!hasCoords(start) && !hasCoords(end)) {
    return <Placeholder height={height} text="No location recorded for this trip." />;
  }

  // A missing end is (0,0); leave it out so the map doesn't zoom out to the Gulf of Guinea.
  const line: GeoPoint[] = route && route.length >= 2 ? route : [start, end].filter(hasCoords);
  // About 1.2 % of the route's extent: visible at any zoom, never bigger than a junction.
  const spanM =
    line.length >= 2
      ? Math.max(
          (Math.max(...line.map((p) => p.lat)) - Math.min(...line.map((p) => p.lat))) * 111_000,
          (Math.max(...line.map((p) => p.lon)) - Math.min(...line.map((p) => p.lon))) * 102_000
        )
      : 1_000;
  const dotRadiusM = Math.min(250, Math.max(25, spanM * 0.012));

  if (!MAPS_AVAILABLE) {
    return <Placeholder height={height} text={MAP_MISSING_TEXT} />;
  }

  return (
    <View style={[styles.wrap, { height }]}>
      <MapView
        camera={cameraOf([...line, ...pins.flatMap((e) => (e.location ? [e.location] : []))].filter(hasCoords), height)}
        markers={[
          ...(hasCoords(start) ? [{ point: start, title: start.label ?? 'Start', icon: 'flag.fill' as const, tint: theme.green }] : []),
          ...(hasCoords(end) ? [{ point: end, title: end.label ?? 'End', icon: 'mappin' as const, tint: theme.red }] : []),
        ]}
        lines={[{ points: line, color: theme.blue, width: 6 }]}
        // Driving events as small dots, sized to the map, so they mark the route without hiding it.
        circles={pins.flatMap((e) => (e.location ? [{ id: e.id, center: e.location, radiusM: dotRadiusM, color: theme[EVENT_META[e.type].color] }] : []))}
      />
    </View>
  );
}

/** Why there's no map: Expo Go, or an Android build without a Google Maps key. */
export const MAP_MISSING_TEXT = 'Map appears in the full app build (Android builds need a Google Maps key).';

function Placeholder({ height, text }: { height: number; text: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.wrap, styles.placeholder, { height, backgroundColor: theme.fillTertiary }]}>
      <AppText variant="footnote" color="secondaryLabel" align="center">
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: radius.tile,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
});
