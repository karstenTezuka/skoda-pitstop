import { requireOptionalNativeModule } from 'expo';
import Constants from 'expo-constants';
import { AppleMaps, GoogleMaps } from 'expo-maps';
import { Platform, StyleSheet } from 'react-native';

import type { GeoPoint } from '@/model/types';

import type { IconName } from './icon';

export interface MapMarker {
  point: GeoPoint;
  title: string;
  /** SF Symbol shown in the iOS marker; Android uses Google's default pin. */
  icon?: IconName;
  tint?: string;
}

export interface MapLine {
  points: GeoPoint[];
  color: string;
  width: number;
}

export interface MapCircle {
  id: string;
  center: GeoPoint;
  radiusM: number;
  color: string;
}

export interface MapViewProps {
  camera?: { center: GeoPoint; zoom: number };
  markers?: MapMarker[];
  lines?: MapLine[];
  circles?: MapCircle[];
  traffic?: boolean;
  compass?: boolean;
}

/** Google Maps on Android needs an API key at build time (GOOGLE_MAPS_API_KEY, see app.config.ts). */
const GOOGLE_KEY: string | undefined = Constants.expoConfig?.android?.config?.googleMaps?.apiKey;

/**
 * True when this build can draw a map: Apple Maps on iOS, Google Maps on
 * Android when a key was configured. False in Expo Go, which lacks expo-maps.
 */
export const MAPS_AVAILABLE =
  requireOptionalNativeModule('ExpoMaps') != null && (Platform.OS === 'ios' || (Platform.OS === 'android' && !!GOOGLE_KEY));

const coords = (p: GeoPoint) => ({ latitude: p.lat, longitude: p.lon });

/** One map component for both platforms; callers check MAPS_AVAILABLE first. */
export function MapView({ camera, markers = [], lines = [], circles = [], traffic = false, compass = false }: MapViewProps) {
  const cameraPosition = camera ? { coordinates: coords(camera.center), zoom: camera.zoom } : undefined;

  if (Platform.OS === 'android') {
    return (
      <GoogleMaps.View
        style={StyleSheet.absoluteFill}
        cameraPosition={cameraPosition}
        colorScheme={GoogleMaps.MapColorScheme.FOLLOW_SYSTEM}
        markers={markers.map((m) => ({ coordinates: coords(m.point), title: m.title }))}
        polylines={lines.map((l) => ({ coordinates: l.points.map(coords), color: l.color, width: l.width * 2 }))}
        circles={circles.map((c) => ({ center: coords(c.center), radius: c.radiusM, color: c.color, lineColor: '#FFFFFF', lineWidth: 2 }))}
        properties={{ isTrafficEnabled: traffic, selectionEnabled: false, isMyLocationEnabled: false }}
        uiSettings={{ compassEnabled: compass, scaleBarEnabled: false, togglePitchEnabled: false, myLocationButtonEnabled: false, zoomControlsEnabled: false }}
      />
    );
  }

  return (
    <AppleMaps.View
      style={StyleSheet.absoluteFill}
      cameraPosition={cameraPosition}
      markers={markers.map((m) => ({ coordinates: coords(m.point), title: m.title, systemImage: m.icon, tintColor: m.tint }))}
      polylines={lines.map((l) => ({ coordinates: l.points.map(coords), color: l.color, width: l.width }))}
      circles={circles.map((c) => ({ id: c.id, center: coords(c.center), radius: c.radiusM, color: c.color, lineColor: '#FFFFFF', lineWidth: 2 }))}
      properties={{ isTrafficEnabled: traffic, selectionEnabled: false }}
      uiSettings={{ compassEnabled: compass, scaleBarEnabled: false, togglePitchEnabled: false, myLocationButtonEnabled: false }}
    />
  );
}
