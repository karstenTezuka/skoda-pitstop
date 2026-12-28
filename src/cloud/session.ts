import * as SecureStore from 'expo-secure-store';

/**
 * Everything needed to talk to the VW backend without a new OTP.
 * Persisted in the iOS Keychain, one entry per field (Keychain items are size-limited).
 */
export interface CloudSession {
  deviceId: string;
  mobile: string;
  installationId: number | null;
  loginId: number | null;
  userId: number | null;
  signStamp: number | null;
  /** savwconnect bearer: bootstrap token, or the CRM token when the server issues one. */
  token: string | null;
  tokenTs: number | null;
  verified: boolean;
  vin: string | null;
  /** Phone number registered on the telematics device, "+91…". */
  telePhone: string | null;
  cerenceToken: string | null;
  teleToken: string | null;
  /**
   * Where teleToken comes from and which host it talks to:
   *  - 'cms'     : Cerence host, token minted from cerenceToken (the dongle/VW route).
   *  - 'cerence' : Cerence host, token from Cerence's own OTP login; teleRefreshToken renews it.
   *  - 'inbuilt' : in-built (eSIM) host interface.prod-savwconnect.com, token from getAuthCode → accessToken.
   */
  teleSource: 'cms' | 'cerence' | 'inbuilt' | null;
  teleRefreshToken: string | null;
  /** Pending Cerence OTP login between sending and confirming the code. Not persisted. */
  cerenceOtpSessionId: string | null;
  carId: string | null;
  /** When the car was first connected to the telematics service (from its token response). */
  connectedSince: number | null;
  /** When the car's connected-services (eSIM) plan ends, from the eSIM car record. */
  connectivityEnd: number | null;
  /** Cached mapped VehicleProfile JSON and when it was fetched. */
  profileJson: string | null;
  profileTs: number | null;
}

export interface SessionStore {
  load(): Promise<CloudSession | null>;
  save(session: CloudSession): Promise<void>;
  clear(): Promise<void>;
}

const FIELDS: (keyof CloudSession)[] = [
  'deviceId',
  'mobile',
  'installationId',
  'loginId',
  'userId',
  'signStamp',
  'token',
  'tokenTs',
  'verified',
  'vin',
  'telePhone',
  'cerenceToken',
  'teleToken',
  'teleSource',
  'teleRefreshToken',
  'carId',
  'connectedSince',
  'connectivityEnd',
  'profileJson',
  'profileTs',
];

const PREFIX = 'vw.';

export function emptySession(deviceId: string): CloudSession {
  return {
    deviceId,
    mobile: '',
    installationId: null,
    loginId: null,
    userId: null,
    signStamp: null,
    token: null,
    tokenTs: null,
    verified: false,
    vin: null,
    telePhone: null,
    cerenceToken: null,
    teleToken: null,
    teleSource: null,
    teleRefreshToken: null,
    cerenceOtpSessionId: null,
    carId: null,
    connectedSince: null,
    connectivityEnd: null,
    profileJson: null,
    profileTs: null,
  };
}

/** RFC 4122 v4-shaped id. Identifies this install to VW; not a secret. */
export function newDeviceId(): string {
  const hex = '0123456789abcdef';
  let s = '';
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) s += '-';
    else if (i === 14) s += '4';
    else if (i === 19) s += hex[8 + Math.floor(Math.random() * 4)];
    else s += hex[Math.floor(Math.random() * 16)];
  }
  return s;
}

export const keychainSessionStore: SessionStore = {
  async load() {
    const values = await Promise.all(FIELDS.map((f) => SecureStore.getItemAsync(PREFIX + f)));
    const raw = Object.fromEntries(FIELDS.map((f, i) => [f, values[i]]));
    if (!raw.deviceId) return null;
    const s = emptySession(raw.deviceId);
    const num = (v: string | null) => (v == null || v === '' ? null : Number(v));
    return {
      ...s,
      mobile: raw.mobile ?? '',
      installationId: num(raw.installationId),
      loginId: num(raw.loginId),
      userId: num(raw.userId),
      signStamp: num(raw.signStamp),
      token: raw.token || null,
      tokenTs: num(raw.tokenTs),
      verified: raw.verified === 'true',
      vin: raw.vin || null,
      telePhone: raw.telePhone || null,
      cerenceToken: raw.cerenceToken || null,
      teleToken: raw.teleToken || null,
      teleSource:
        raw.teleSource === 'cms' || raw.teleSource === 'cerence' || raw.teleSource === 'inbuilt' ? raw.teleSource : null,
      teleRefreshToken: raw.teleRefreshToken || null,
      carId: raw.carId || null,
      connectedSince: num(raw.connectedSince),
      connectivityEnd: num(raw.connectivityEnd),
      profileJson: raw.profileJson || null,
      profileTs: num(raw.profileTs),
    };
  },
  async save(session) {
    await Promise.all(
      FIELDS.map((f) => {
        const v = session[f];
        return v == null || v === '' ? SecureStore.deleteItemAsync(PREFIX + f) : SecureStore.setItemAsync(PREFIX + f, String(v));
      })
    );
  },
  async clear() {
    // Keep the device id so VW sees the same installation next time.
    await Promise.all(FIELDS.filter((f) => f !== 'deviceId').map((f) => SecureStore.deleteItemAsync(PREFIX + f)));
  },
};

export function memorySessionStore(initial: CloudSession | null = null): SessionStore {
  let current = initial;
  return {
    load: async () => (current ? { ...current } : null),
    save: async (s) => {
      current = { ...s };
    },
    clear: async () => {
      current = current ? emptySession(current.deviceId) : null;
    },
  };
}
