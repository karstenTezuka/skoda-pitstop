import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Build settings that differ per person live in environment variables (put them
 * in .env.local, which git ignores; see .env.example). Nothing personal is
 * committed here.
 *
 *   PITSTOP_BUNDLE_ID   your own reverse-domain id, e.g. com.yourname.pitstop
 *   APPLE_TEAM_ID       your Apple team (Xcode › Settings › Accounts); iOS only
 *   GOOGLE_MAPS_API_KEY Maps SDK for Android key; without it Android shows no maps
 *   EAS_PROJECT_ID      your Expo project id, only for cloud builds (`eas init` prints it)
 */
const bundleId = process.env.PITSTOP_BUNDLE_ID || 'com.example.pitstop';
const appleTeamId = process.env.APPLE_TEAM_ID || undefined;
const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY || undefined;
// EAS build servers set EAS_BUILD_PROJECT_ID themselves.
const easProjectId = process.env.EAS_PROJECT_ID || process.env.EAS_BUILD_PROJECT_ID || undefined;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Skoda Pitstop C',
  slug: 'pitstop',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'pitstop',
  userInterfaceStyle: 'automatic',
  ios: {
    icon: './assets/expo.icon',
    bundleIdentifier: bundleId,
    appleTeamId,
    supportsTablet: false,
    infoPlist: {},
  },
  android: {
    package: bundleId,
    adaptiveIcon: {
      backgroundColor: '#0B0B0D',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    // Pitstop never reads the phone's location (docs/adr/0006) or shared storage (exports go through the share
    // sheet), and never draws over other apps; keep libraries and the template from adding these.
    blockedPermissions: [
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_BACKGROUND_LOCATION',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
    ],
    ...(googleMapsApiKey ? { config: { googleMaps: { apiKey: googleMapsApiKey } } } : {}),
  },
  plugins: [
    // Lowest supported iOS version for this Skoda build.
    ['expo-build-properties', { ios: { deploymentTarget: '17.0' } }],
    'expo-router',
    ['expo-splash-screen', { backgroundColor: '#0B0B0D', image: './assets/images/splash-icon.png', imageWidth: 140 }],
    'expo-sqlite',
    ['expo-secure-store', { faceIDPermission: false }],
    'expo-background-task',
    ['expo-notifications', { icon: './assets/images/notification-icon.png', color: '#FF3B30', enableRemoteNotifications: false }],
    'expo-maps',
    './plugins/with-android-keep-rules',
  ],
  ...(easProjectId ? { extra: { ...config.extra, eas: { projectId: easProjectId } } } : {}),
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
});
