/**
 * Skoda / VW India (SAVWIPL) Connect endpoints and client identity. See docs/adr/0002.
 * Skoda and Volkswagen India share one backend; only the brand code differs (Skoda "C", VW "VW"),
 * as found in CarPulse (github.com/CaptainT33mo/skoda-vw-app, MIT).
 */
export const HOSTS = {
  auth: 'https://savwconnect.com/authentication/api/',
  registration: 'https://savwconnect.com/registration/api/',
  personalAssist: 'https://savwconnect.com/personalassist/api/',
  /** Cerence telematics, used by cars with the plug-in OBD dongle. */
  telematics: 'https://savwipl-connect15.in.onecloud.cerenceapi.com',
  /**
   * In-built (eSIM) telematics, used by factory-connected cars that Cerence rejects with error 1109.
   * Same /api/v1/car shape as Cerence, on Skoda's own host. From the MySkoda Plus app (InbuildTelematicsNetworkService).
   */
  inbuiltTelematics: 'https://interface.prod-savwconnect.com/V1',
  /** In-built (eSIM) live push feed, Socket.IO v2 (path /realsync/socket/socket.io). */
  inbuiltLive: 'https://socket.prod-savwconnect.com',
} as const;

/** Socket.IO namespace/path segment for the in-built (eSIM) live feed. */
export const INBUILT_LIVE_NAMESPACE = '/realsync/socket/';

/** savwconnect.com brand code: what the MySkoda app sends. */
export const BRAND = 'C';

/** The backend expects the official Android client's identity. */
export const CLIENT = {
  userAgent: 'okhttp/4.12.0',
  appDisplayVersion: '2.0.29',
  appVersionWhileInstall: 44,
  deviceName: 'google',
  deviceOS: 'Android',
  deviceOsVersion: '14',
} as const;

/** Bootstrap token lives ~30 min; renew a little early. */
export const BOOTSTRAP_TTL_MS = 25 * 60 * 1000;
/** Vehicle profile (dates, VIN) changes rarely. */
export const PROFILE_TTL_MS = 24 * 60 * 60 * 1000;
/** The trips endpoint rejects windows longer than this. */
export const MAX_TRIP_WINDOW_S = 2_592_000;
export const REQUEST_TIMEOUT_MS = 20_000;

export interface CloudKeys {
  data: string;
  request: string;
}

/**
 * Keys come from .env.local (see scripts/fetch-vw-keys.mjs). Expo inlines
 * EXPO_PUBLIC_* at build time, so these must be literal property reads.
 */
export function loadKeys(): CloudKeys | null {
  const data = process.env.EXPO_PUBLIC_VW_KEY_DATA;
  const request = process.env.EXPO_PUBLIC_VW_KEY_REQUEST;
  if (!data || !request || data.length !== 8 || request.length !== 8) return null;
  return { data, request };
}
