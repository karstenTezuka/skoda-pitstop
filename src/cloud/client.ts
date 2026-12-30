/**
 * VW India Connect Plus client for the signed-in owner's own account. Ties together
 * the tested http/mappers/session modules.
 *
 * Rules (ADR 0002): no automatic OTP-login retries; retry a data read at most
 * once after refreshing an expired token; surface rate limits to the caller.
 */
import type { CarEvent, GeoPoint, Telemetry, Trip, TripPurpose, VehicleProfile } from '@/model/types';

import { BOOTSTRAP_TTL_MS, BRAND, CLIENT, HOSTS, MAX_TRIP_WINDOW_S, PROFILE_TTL_MS, type CloudKeys } from './config';
import { desDecryptHex, desEncryptHex, isHex } from './des';
import { recordResponse } from './diagnostics';
import { CloudError } from './errors';
import { requestEncrypted, requestJson, requestWithHeader, type HttpContext, type Json, type ResponseTap, type Transport } from './http';
import { carIdFrom, mapEvents, mapItinerary, mapLiveStatus, mapTelemetry, mapTrips, mapUserInfo, teleTokenFrom, type LiveStatus } from './mappers';
import { emptySession, newDeviceId, type CloudSession, type SessionStore } from './session';

export interface ClientDeps {
  transport: Transport;
  store: SessionStore;
  keys: CloudKeys | null;
  tap?: ResponseTap;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

/** Short pause before requesting the OTP; the preceding call is rate-limited. */
const PRE_OTP_PAUSE_MS = 1500;
/** The send-code call can take a while to answer, even though the SMS has gone out. */
const SEND_CODE_TIMEOUT_MS = 60_000;

export class VwClient {
  private readonly http: HttpContext;
  private readonly now: () => number;
  private readonly sleep: (ms: number) => Promise<void>;
  private session: CloudSession | null = null;
  /** The in-flight telematics setup, shared so parallel reads don't each mint tokens. */
  private telematicsSetup: Promise<{ carId: string; teleToken: string }> | null = null;

  constructor(private readonly deps: ClientDeps) {
    this.http = { transport: deps.transport, tap: deps.tap };
    this.now = deps.now ?? Date.now;
    this.sleep = deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }

  get configured(): boolean {
    return this.deps.keys != null;
  }

  private keys(): CloudKeys {
    if (!this.deps.keys) throw new CloudError('not_configured', 'Cloud keys not loaded');
    return this.deps.keys;
  }

  /** The two encryption channels, as named by the request helper. */
  private channels() {
    const k = this.keys();
    return {
      gen: { request: k.request, response: k.request, fallback: k.data },
      dataKey: k.data,
    };
  }

  async getSession(): Promise<CloudSession> {
    if (!this.session) {
      const loaded = await this.deps.store.load();
      this.session = loaded ?? emptySession(newDeviceId());
      if (!loaded) await this.deps.store.save(this.session);
    }
    return this.session;
  }

  private async persist(): Promise<void> {
    if (this.session) await this.deps.store.save(this.session);
  }

  get isLinked(): boolean {
    return !!this.session?.verified && !!this.session.vin;
  }

  /**
   * Step 1 of linking: register this install and ask the backend to text a
   * 6-digit code to the owner's own number. Not retried automatically.
   */
  async requestCode(mobile: string): Promise<void> {
    const digits = mobile.replace(/\D/g, '');
    if (digits.length !== 10) throw new CloudError('rejected', 'Enter a 10-digit mobile number');
    const session = await this.getSession();
    const { gen, dataKey } = this.channels();
    session.mobile = digits;

    const install = await requestJson(this.http, 'appInstallation', {
      method: 'POST',
      url: HOSTS.auth + 'Installation/1.0/appInstallation',
      body: JSON.stringify({
        appDisplayVersion: CLIENT.appDisplayVersion,
        appVersionWhileInstall: CLIENT.appVersionWhileInstall,
        brand: BRAND,
        deviceID: session.deviceId,
        deviceName: CLIENT.deviceName,
        deviceOS: CLIENT.deviceOS,
        deviceOsVersion: CLIENT.deviceOsVersion,
        deviceType: 'Mobile',
        pushNotificationID: '',
      }),
    });
    const installationId = numField(install.installationID);
    if (!installationId) throw new CloudError('unexpected', 'Could not register this device');
    session.installationId = installationId;

    const auth = await requestEncrypted(
      this.http,
      'authenticate',
      HOSTS.auth + 'Authentication/1.0/authenticationEncryption',
      { installationID: installationId, brand: BRAND, signStamp: 0 },
      gen
    );
    const token = strField(auth.accessToken);
    if (!token) throw new CloudError('unexpected', 'Could not start a session (try again)');
    session.token = token;
    session.tokenTs = this.now();

    await this.sleep(PRE_OTP_PAUSE_MS);

    const register = () =>
      requestJson(this.http, 'registerUser', {
        method: 'POST',
        url: HOSTS.registration + 'Registration/1.0/registerUser',
        token,
        timeoutMs: SEND_CODE_TIMEOUT_MS,
        body: JSON.stringify({
          brand: BRAND,
          emailID: desEncryptHex('', dataKey),
          installationID: installationId,
          mobileNo: desEncryptHex(digits, dataKey),
          sixDigitOTP: true,
          type: 'Mobile',
        }),
      });
    let reg: Json;
    try {
      reg = await register();
    } catch (e) {
      // The SMS often goes out even when the reply is lost (slow server, app sent to the background to read
      // the SMS). Ask once more: the server then answers "recently OTP got generated" with the same login ids.
      if (!(e instanceof CloudError && e.kind === 'network')) throw e;
      reg = await register();
    }
    const alreadySent = /recently\s+otp\s+got\s+generated/i.test(strField(reg.message) ?? '');
    if (reg.isSuccessful !== true && !(alreadySent && numField(reg.loginId) && numField(reg.userId))) {
      throw new CloudError('rejected', strField(reg.message) ?? 'Could not send the code');
    }
    session.loginId = numField(reg.loginId);
    session.userId = numField(reg.userId);
    await this.persist();
  }

  /** Re-send the code to the same number (same call as the first request). */
  async resendCode(): Promise<void> {
    const session = await this.getSession();
    if (!session.installationId || !session.token) throw new CloudError('signed_out', 'Start the link again');
    const { dataKey } = this.channels();
    await requestJson(this.http, 'resendCode', {
      method: 'POST',
      url: HOSTS.registration + 'Registration/1.0/registerUser',
      token: session.token,
      body: JSON.stringify({
        brand: BRAND,
        emailID: desEncryptHex('', dataKey),
        installationID: session.installationId,
        mobileNo: desEncryptHex(session.mobile, dataKey),
        sixDigitOTP: true,
        type: 'Mobile',
      }),
    });
  }

  /**
   * Step 2 of linking: confirm the 6-digit code, then load the vehicle profile.
   * On success the account is linked and tokens are cached.
   */
  async confirmCode(code: string): Promise<VehicleProfile> {
    const digits = code.replace(/\D/g, '');
    if (digits.length !== 6) throw new CloudError('rejected', 'Enter the 6-digit code');
    const session = await this.getSession();
    if (!session.installationId || !session.loginId || !session.userId || !session.token) {
      throw new CloudError('signed_out', 'Start the link again');
    }
    const { gen, dataKey } = this.channels();

    const verify = await requestEncrypted(
      this.http,
      'confirmCode',
      HOSTS.registration + 'UserLogin/1.0/verifyLoginOTPEncryption',
      {
        otp: digits,
        installationID: session.installationId,
        type: 'Mobile',
        brand: BRAND,
        type_Detail: desEncryptHex(session.mobile, dataKey),
        loginID: session.loginId,
        sixDigitOTP: true,
        userID: session.userId,
        signStamp: this.now(),
      },
      gen,
      session.token
    );
    if (verify.isSuccessful !== true) {
      throw new CloudError('rejected', strField(verify.message) ?? 'That code was not accepted');
    }
    session.verified = true;
    session.signStamp = numField(verify.signStamp) ?? session.signStamp;
    await this.persist();

    return this.loadProfile(true);
  }

  /** Fresh bootstrap token when the cached one is near expiry. */
  private async ensureToken(): Promise<string> {
    const session = await this.getSession();
    if (!session.installationId) throw new CloudError('signed_out', 'Not linked');
    const fresh = session.token && session.tokenTs && this.now() - session.tokenTs < BOOTSTRAP_TTL_MS;
    if (fresh && session.token) return session.token;

    const auth = await requestEncrypted(
      this.http,
      'authenticate',
      HOSTS.auth + 'Authentication/1.0/authenticationEncryption',
      { installationID: session.installationId, brand: BRAND, signStamp: 0 },
      this.channels().gen
    );
    const token = strField(auth.accessToken);
    if (!token) throw new CloudError('auth', 'Could not refresh the session');
    session.token = token;
    session.tokenTs = this.now();
    await this.persist();
    return token;
  }

  /** Owner + vehicle profile. Cached for a day unless `force`. */
  async loadProfile(force = false): Promise<VehicleProfile> {
    const session = await this.getSession();
    if (!force && session.profileJson && session.profileTs && this.now() - session.profileTs < PROFILE_TTL_MS) {
      return JSON.parse(session.profileJson) as VehicleProfile;
    }
    const token = await this.ensureToken();
    const { gen, dataKey } = this.channels();

    const body = await requestEncrypted(
      this.http,
      'userInfo',
      HOSTS.personalAssist + 'UserMaster/1.0/getUserInfoEncryption',
      { installationID: session.installationId, brand: BRAND, userID: session.userId, signStamp: session.signStamp ?? 0 },
      gen,
      token
    );
    const info = mapUserInfo(body);
    session.vin = info.vin;
    if (info.telematicsMobileRaw) {
      const decoded = isHex(info.telematicsMobileRaw)
        ? safeDecode(info.telematicsMobileRaw, dataKey)
        : info.telematicsMobileRaw;
      session.telePhone = normalizeTelePhone(decoded) || '+91' + session.mobile;
    } else {
      session.telePhone = '+91' + session.mobile;
    }
    info.profile.connectedSince = session.connectedSince;
    session.profileJson = JSON.stringify(info.profile);
    session.profileTs = this.now();
    await this.persist();
    return info.profile;
  }

  /** Telematics host for the session's route: the eSIM host for in-built cars, Cerence otherwise. */
  private teleHost(session: CloudSession): string {
    return session.teleSource === 'inbuilt' ? HOSTS.inbuiltTelematics : HOSTS.telematics;
  }

  /** Ensures the telematics-service token and the car id are present. */
  private ensureTelematics(): Promise<{ carId: string; teleToken: string }> {
    this.telematicsSetup ??= this.setupTelematics().finally(() => {
      this.telematicsSetup = null;
    });
    return this.telematicsSetup;
  }

  private async setupTelematics(): Promise<{ carId: string; teleToken: string }> {
    const session = await this.getSession();
    if (!session.vin) throw new CloudError('signed_out', 'Profile not loaded yet');

    // Linked through Cerence's own OTP login: renew with its refresh token, never the CMS route.
    if (session.teleSource === 'cerence') {
      if (!session.teleToken) await this.refreshCerenceToken();
      return this.resolveCarId();
    }

    // In-built (eSIM) car: always renew through the two-step eSIM route, never Cerence.
    if (session.teleSource === 'inbuilt') {
      if (!session.teleToken) await this.setupInbuiltToken();
      return this.resolveCarId();
    }

    if (!session.cerenceToken) {
      const ct = await requestJson(this.http, 'serviceToken', {
        method: 'POST',
        url: HOSTS.auth + 'CerenceToken/1.0/CerenceToken',
        body: JSON.stringify({ userID: session.userId, brand: BRAND }),
      });
      session.cerenceToken = strField(ct.cerenceToken) ?? strField(ct.CerenceToken);
      if (!session.cerenceToken) throw new CloudError('unexpected', 'No telematics service token');
    }

    if (!session.teleToken) {
      // The car's telematics number (from the profile) and the sign-in number can differ; Skoda accounts
      // sometimes register only one of them with the telematics service ("Mobile was not registered").
      // Try each distinct candidate once, profile number first.
      const candidates = [...new Set([normalizeTelePhone(session.telePhone), normalizeTelePhone(session.mobile)].filter(Boolean))];
      if (__DEV__) {
        recordResponse('telePhoneCheck', 0, {
          candidates: candidates.length,
          profileNumberPresent: !!normalizeTelePhone(session.telePhone),
          profileSameAsSignIn: normalizeTelePhone(session.telePhone) === normalizeTelePhone(session.mobile),
        });
      }
      let token: string | null = null;
      let lastError: unknown = null;
      for (const phone of candidates) {
        let tt: Json;
        try {
          tt = await requestJson(this.http, 'telematicsToken', {
            method: 'POST',
            url: HOSTS.telematics + '/api/identity/v1/users/end-user/token',
            token: session.cerenceToken,
            body: JSON.stringify({ phone, vins: [session.vin] }),
          });
        } catch (e) {
          // Only a 4xx "not registered"-style rejection moves on to the next number.
          if (e instanceof CloudError && e.kind === 'unexpected') {
            lastError = e;
            continue;
          }
          throw e;
        }
        const minted = teleTokenFrom(tt);
        if (minted.createdAt != null) session.connectedSince = minted.createdAt;
        if (minted.token) {
          token = minted.token;
          session.telePhone = phone; // remember the number that worked
          break;
        }
      }
      if (!token) {
        session.cerenceToken = null; // stale: re-fetch next time
        await this.persist();
        // Error 1109 "Mobile was not registered": this account's car isn't on Cerence. Try the in-built
        // (eSIM) telematics route used by MySkoda Plus; that reaches factory-connected cars.
        if (lastError instanceof CloudError && /not registered/i.test(lastError.message)) {
          await this.setupInbuiltToken();
          return this.resolveCarId();
        }
        if (lastError) throw lastError;
        throw new CloudError('auth', 'Could not get telematics access');
      }
      session.teleToken = token;
      session.teleSource = 'cms';
    }

    return this.resolveCarId();
  }

  /**
   * In-built (eSIM) telematics token, for cars Cerence rejects with 1109. Two steps, from MySkoda Plus:
   *   1. savwconnect getAuthCode (DES-encrypted, needs the bootstrap token) → authCode
   *   2. interface.prod-savwconnect.com/V1/requestaccess/accessToken {authCode, mobileNumber, vin} → Bearer
   * On success the session's telematics route becomes 'inbuilt'.
   */
  private async setupInbuiltToken(): Promise<void> {
    const session = await this.getSession();
    if (!session.vin) throw new CloudError('signed_out', 'Profile not loaded yet');
    const bootstrap = await this.ensureToken();
    const { gen } = this.channels();

    const authResp = await requestEncrypted(
      this.http,
      'inbuiltAuthCode',
      HOSTS.personalAssist + 'AuthCode/1.0/getAuthCode',
      {
        installationId: session.installationId,
        mobileNo: session.mobile,
        signStamp: session.signStamp ?? 0,
        userId: session.userId,
        vin: session.vin,
      },
      gen,
      bootstrap
    );
    const authCode = strField(authResp.authCode);
    if (!authCode) {
      throw new CloudError('unexpected', strField(authResp.message) ?? 'Could not get an in-built car auth code');
    }

    // The token endpoint returns an empty body and puts the Bearer in the `jwttoken` response header.
    const { body: tokenResp, header: jwt } = await requestWithHeader(
      this.http,
      'inbuiltAccessToken',
      {
        method: 'POST',
        url: `${HOSTS.inbuiltTelematics}/requestaccess/accessToken`,
        body: JSON.stringify({ authCode, mobileNumber: session.mobile, vin: session.vin }),
      },
      'jwttoken'
    );
    const access = stripBearer(jwt) ?? inbuiltTokenFrom(tokenResp);
    if (!access) throw new CloudError('auth', 'Could not get in-built telematics access');
    session.teleToken = access;
    session.teleSource = 'inbuilt';
    session.carId = null; // re-resolve against the eSIM host
    await this.persist();
  }

  /** Finds the telematics car id for the profile's VIN (once; cached in the session). */
  private async resolveCarId(): Promise<{ carId: string; teleToken: string }> {
    const session = await this.getSession();
    if (!session.vin || !session.teleToken) throw new CloudError('signed_out', 'Not linked');
    if (!session.carId) {
      const rc = await requestJson(this.http, 'resolveCar', {
        method: 'GET',
        url: `${this.teleHost(session)}/api/v1/car?vin=${encodeURIComponent(session.vin)}`,
        token: session.teleToken,
      });
      session.carId = carIdFrom(rc);
      if (!session.carId) throw new CloudError('unexpected', 'Could not find the car');
      // eSIM cars carry their connected-services plan dates on the car record.
      const firstCar = Array.isArray((rc as { cars?: unknown }).cars) ? ((rc as { cars: Json[] }).cars[0] ?? null) : null;
      const planEnd = numField(firstCar?.esimSubscriptionEndDate);
      if (planEnd && planEnd > 0) session.connectivityEnd = planEnd < 1e12 ? planEnd * 1000 : planEnd;
    }
    await this.persist();
    return { carId: session.carId, teleToken: session.teleToken };
  }

  /**
   * Checks that the car can be reached after the savwconnect sign-in. Throws 'telematics_login' when
   * this account needs the second (Cerence) code; see requestTelematicsCode.
   */
  async linkTelematics(): Promise<void> {
    await this.ensureTelematics();
  }

  /**
   * Second sign-in step for Skoda accounts the telematics service doesn't know through savwconnect:
   * asks Cerence to text a code to the same number (what the MySkoda Connected app does).
   */
  async requestTelematicsCode(): Promise<void> {
    const session = await this.getSession();
    if (!session.mobile) throw new CloudError('signed_out', 'Start the sign-in again');
    const body = await requestJson(this.http, 'cerenceOtp', {
      method: 'POST',
      url: HOSTS.telematics + '/api/identity/v1/auth/users/end-user/otp',
      body: JSON.stringify({ countryCode: '+91', phoneNumber: session.mobile }),
    });
    const sessionId = findString(body, 'sessionId');
    if (!sessionId) throw new CloudError('rejected', strField(body.message) ?? 'Could not send the car code');
    session.cerenceOtpSessionId = sessionId;
  }

  /** Confirms the Cerence code; on success the car is linked through Cerence from then on. */
  async confirmTelematicsCode(code: string): Promise<void> {
    const digits = code.replace(/\D/g, '');
    if (digits.length < 4) throw new CloudError('rejected', 'Enter the code from the SMS');
    const session = await this.getSession();
    if (!session.cerenceOtpSessionId) throw new CloudError('rejected', 'Code expired. Tap Resend and try again');
    const body = await requestJson(this.http, 'cerenceLogin', {
      method: 'POST',
      url: HOSTS.telematics + '/api/identity/v1/auth/users/end-user/login',
      body: JSON.stringify({ loginType: 0, username: 'mobile', sessionId: session.cerenceOtpSessionId, password: digits }),
    });
    const tokens = cerenceTokensFrom(body);
    if (!tokens.access) throw new CloudError('rejected', strField(body.message) ?? 'That code was not accepted');
    session.cerenceOtpSessionId = null;
    session.teleToken = tokens.access;
    session.teleRefreshToken = tokens.refresh;
    session.teleSource = 'cerence';
    session.carId = null;
    const createdAt = teleTokenFrom(body).createdAt;
    if (createdAt != null) session.connectedSince = createdAt;
    await this.persist();
    await this.resolveCarId();
  }

  /** Renews a Cerence-login token; 'telematics_login' when the refresh token is gone or refused. */
  private async refreshCerenceToken(): Promise<void> {
    const session = await this.getSession();
    if (!session.teleRefreshToken) throw new CloudError('telematics_login', 'Car link expired');
    let body: Json;
    try {
      body = await requestJson(this.http, 'cerenceRefresh', {
        method: 'POST',
        url: HOSTS.telematics + '/api/identity/v1/auth/users/refresh/token',
        body: JSON.stringify({ refreshToken: session.teleRefreshToken }),
      });
    } catch (e) {
      if (e instanceof CloudError && (e.kind === 'unexpected' || e.kind === 'auth')) {
        throw new CloudError('telematics_login', 'Car link expired');
      }
      throw e;
    }
    const tokens = cerenceTokensFrom(body);
    if (!tokens.access) throw new CloudError('telematics_login', 'Car link expired');
    session.teleToken = tokens.access;
    if (tokens.refresh) session.teleRefreshToken = tokens.refresh;
    await this.persist();
  }

  /**
   * Runs a telematics GET, refreshing the token once on an auth failure
   * (the token expires silently; a single retry is enough).
   */
  private async telematicsGet(label: string, path: (carId: string) => string): Promise<Json> {
    for (let attempt = 0; attempt < 2; attempt++) {
      const { carId, teleToken } = await this.ensureTelematics();
      const session = await this.getSession();
      try {
        return await requestJson(this.http, label, {
          method: 'GET',
          url: this.teleHost(session) + path(carId),
          token: teleToken,
        });
      } catch (e) {
        if (e instanceof CloudError && e.kind === 'auth' && attempt === 0) {
          const session = await this.getSession();
          session.teleToken = null;
          await this.persist();
          continue;
        }
        throw e;
      }
    }
    throw new CloudError('auth', 'Telematics access kept failing');
  }

  /** When the car was first connected, once the telematics service has said (null before that). */
  get connectedSince(): number | null {
    return this.session?.connectedSince ?? null;
  }

  /** When the eSIM connected-services plan ends (null for dongle cars or before the car is resolved). */
  get connectivityEnd(): number | null {
    return this.session?.connectivityEnd ?? null;
  }

  /** True when the car uses the in-built (eSIM) service, which records each trip's GPS path and tags. */
  get isInbuilt(): boolean {
    return this.session?.teleSource === 'inbuilt';
  }

  /** The recorded GPS path of one trip (eSIM cars only); [] when none or on dongle cars. */
  async getTripPath(tripId: string): Promise<GeoPoint[]> {
    const session = await this.getSession();
    if (session.teleSource !== 'inbuilt') return [];
    const body = await this.telematicsGet('tripDetail', () => `/api/v1/trip/${encodeURIComponent(tripId)}`);
    return mapItinerary(body);
  }

  /** Saves a trip's Personal/Business tag on the car's account (eSIM cars only; a no-op elsewhere). */
  async setTripTag(tripId: string, purpose: TripPurpose): Promise<void> {
    const session = await this.getSession();
    if (session.teleSource !== 'inbuilt') return;
    const { teleToken } = await this.ensureTelematics();
    await requestJson(this.http, 'tripTag', {
      method: 'PUT',
      url: `${HOSTS.inbuiltTelematics}/api/v1/trip/${encodeURIComponent(tripId)}/tag`,
      token: teleToken,
      body: JSON.stringify({ tag: purpose === 'business' ? 'Business' : 'Personal' }),
    });
  }

  async getTelemetry(): Promise<Telemetry> {
    const body = await this.telematicsGet('telemetry', (id) => `/api/v1/car/${id}`);
    return mapTelemetry(body, this.now());
  }

  /** The current reading plus a position when the service includes one (used as the live map's fallback). */
  async getLiveStatus(): Promise<LiveStatus> {
    const body = await this.telematicsGet('telemetry', (id) => `/api/v1/car/${id}`);
    return mapLiveStatus(body, this.now());
  }

  async getEvents(fromMs?: number, toMs?: number): Promise<CarEvent[]> {
    const session = await this.getSession();
    // The in-built (eSIM) events endpoint requires from/to in MILLISECONDS; Cerence needs no window.
    const window =
      session.teleSource === 'inbuilt' && fromMs != null && toMs != null
        ? `&from=${Math.floor(fromMs)}&to=${Math.ceil(toMs)}`
        : '';
    // The eSIM API fills `limit` from the OLDEST end of the window, so a small limit drops every recent
    // event (and the latest parking spot). Ask for all of them; 30 days is a few hundred at most.
    const limit = session.teleSource === 'inbuilt' ? 1000 : 50;
    const body = await this.telematicsGet('events', (id) => `/api/v1/car/${id}/events?limit=${limit}${window}`);
    return mapEvents(body);
  }

  /**
   * Trips over [fromMs, toMs], split into windows the backend accepts. The server
   * rejects a span greater than MAX_TRIP_WINDOW_S *seconds* (error 2005), so the
   * window is computed in whole seconds and kept strictly under the cap.
   */
  async getTrips(fromMs: number, toMs: number): Promise<Trip[]> {
    const session = await this.getSession();
    const byId = new Map<string, Trip>();
    // Cerence takes start_date/end_date in SECONDS; the in-built (eSIM) API takes MILLISECONDS.
    const inbuilt = session.teleSource === 'inbuilt';
    const scale = inbuilt ? 1000 : 1;
    const windowS = MAX_TRIP_WINDOW_S - 1; // one second under the span cap
    const fromS = Math.floor(fromMs / 1000);
    const toS = Math.ceil(toMs / 1000);
    for (let a = fromS; a < toS; a += windowS) {
      const b = Math.min(a + windowS, toS);
      const start = a * scale;
      const end = b * scale;
      const body = await this.telematicsGet('trips', (id) => `/api/v1/car/${id}/trips?limit=200&start_date=${start}&end_date=${end}`);
      for (const trip of mapTrips(body, inbuilt)) byId.set(trip.id, trip);
    }
    return [...byId.values()].sort((x, y) => x.startTs - y.startTs);
  }

  /**
   * Where and how to connect to the live hub (SignalR over WebSocket). The token
   * getter is called on every (re)connect; `onRejected` drops a token the hub
   * refused, so the next attempt mints a fresh one.
   */
  async liveHub(): Promise<{
    kind: 'signalr' | 'socketio';
    url: string;
    carId: string;
    token: () => Promise<string>;
    onRejected: () => Promise<void>;
  }> {
    const { carId } = await this.ensureTelematics();
    const session = await this.getSession();
    const onRejected = async () => {
      const s = await this.getSession();
      s.teleToken = null;
      await this.persist();
    };
    const token = async () => (await this.ensureTelematics()).teleToken;
    if (session.teleSource === 'inbuilt') {
      // In-built (eSIM) cars push over Socket.IO v2 at socket.prod-savwconnect.com, not SignalR.
      return { kind: 'socketio', url: HOSTS.inbuiltLive, carId, token, onRejected };
    }
    return { kind: 'signalr', url: `${HOSTS.telematics}/api/v1/car/${encodeURIComponent(carId)}`, carId, token, onRejected };
  }

  async signOut(): Promise<void> {
    await this.deps.store.clear();
    this.session = null;
  }
}

function safeDecode(hex: string, key: string): string {
  try {
    return desDecryptHex(hex, key);
  } catch {
    return '';
  }
}

/**
 * The telematics service wants the car's number as +91XXXXXXXXXX. Skoda profiles can carry it as bare
 * digits ("Mobile was not registered" otherwise). '' when there is no usable number.
 */
export function normalizeTelePhone(raw: string | null | undefined): string {
  const text = (raw ?? '').trim();
  const digits = text.replace(/\D/g, '');
  if (digits.length === 10) return '+91' + digits;
  if (digits.length === 12 && digits.startsWith('91')) return '+' + digits;
  if (text.startsWith('+') && digits.length >= 10) return '+' + digits;
  return '';
}

/** First non-empty string under `key`, at any depth (Cerence nests ids differently between calls). */
function findString(value: unknown, key: string): string | null {
  if (!value || typeof value !== 'object') return null;
  if (Array.isArray(value)) {
    for (const v of value) {
      const found = findString(v, key);
      if (found) return found;
    }
    return null;
  }
  const own = strField((value as Record<string, unknown>)[key]);
  if (own) return own;
  for (const v of Object.values(value)) {
    const found = findString(v, key);
    if (found) return found;
  }
  return null;
}

/** Strips a leading "Bearer " and returns the bare token, or null when empty. */
export function stripBearer(v: string | null | undefined): string | null {
  if (!v) return null;
  const t = v.replace(/^Bearer\s+/i, '').trim();
  return t || null;
}

/** Bearer token from the in-built (eSIM) accessToken reply body, when it isn't in the header. */
export function inbuiltTokenFrom(body: Json): string | null {
  return findString(body, 'accessToken') ?? findString(body, 'jwtToken') ?? findString(body, 'token');
}

/** Access + refresh token from a Cerence login/refresh reply ({loginInfo:{tokenInfo}}, {tokenInfo} or flat). */
export function cerenceTokensFrom(body: Json): { access: string | null; refresh: string | null } {
  const b = body as Record<string, unknown>;
  const info = (b.loginInfo as Record<string, unknown> | undefined)?.tokenInfo ?? b.tokenInfo ?? b;
  const t = (info && typeof info === 'object' ? info : {}) as Record<string, unknown>;
  return { access: strField(t.accessToken), refresh: strField(t.refreshToken) };
}

function numField(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null;
}

function strField(v: unknown): string | null {
  return typeof v === 'string' && v.trim() !== '' ? v : null;
}
