import { desDecryptHex, desEncryptHex } from './des';
import { CloudError } from './errors';
import type { HttpRequest, HttpResponse } from './http';
import { memorySessionStore, newDeviceId, emptySession } from './session';
import { normalizeTelePhone, VwClient } from './client';

describe('normalizeTelePhone', () => {
  it('turns Skoda profile numbers into +91XXXXXXXXXX', () => {
    expect(normalizeTelePhone('9876543210')).toBe('+919876543210');
    expect(normalizeTelePhone('919876543210')).toBe('+919876543210');
    expect(normalizeTelePhone('+91 98765 43210')).toBe('+919876543210');
    expect(normalizeTelePhone('+919876543210')).toBe('+919876543210');
  });

  it('returns empty for missing or unusable numbers', () => {
    expect(normalizeTelePhone(null)).toBe('');
    expect(normalizeTelePhone('')).toBe('');
    expect(normalizeTelePhone('12345')).toBe('');
  });
});

// Test keys (not the real ones); the client only needs 8-char DES keys.
const KEYS = { data: 'datakey1', request: 'reqkey12' };

function enc(payload: object): string {
  return desEncryptHex(JSON.stringify(payload), KEYS.request);
}

interface Route {
  match: RegExp;
  handler: (req: HttpRequest) => { status?: number; body: object; headers?: Record<string, string> };
}

/** A scripted transport: matches by URL, records calls, returns canned JSON (and optional headers). */
function makeTransport(routes: Route[]) {
  const calls: { url: string; body?: object; token?: string }[] = [];
  const transport = async (req: HttpRequest): Promise<HttpResponse> => {
    calls.push({ url: req.url, body: req.body ? JSON.parse(req.body) : undefined, token: req.token });
    const route = routes.find((r) => r.match.test(req.url));
    if (!route) throw new Error(`No route for ${req.url}`);
    const { status = 200, body, headers = {} } = route.handler(req);
    return {
      status,
      text: JSON.stringify(body),
      headers: { get: (name: string) => headers[name] ?? headers[name.toLowerCase()] ?? null },
    };
  };
  return { transport, calls };
}

const PROFILE_BODY = {
  data: desEncryptHex(
    JSON.stringify({ vehicle: [{ vinNo: 'VINX', model: 'Virtus', variant: 'Highline', color: 'Blue' }] }),
    KEYS.request
  ),
};

function loginRoutes(): Route[] {
  return [
    { match: /appInstallation/, handler: () => ({ body: { installationID: 101 } }) },
    { match: /authenticationEncryption/, handler: () => ({ body: { data: enc({ accessToken: 'boot-tok' }) } }) },
    { match: /registerUser/, handler: () => ({ body: { isSuccessful: true, loginId: 5, userId: 9 } }) },
    { match: /verifyLoginOTPEncryption/, handler: () => ({ body: { data: enc({ isSuccessful: true, signStamp: 123 }) } }) },
    { match: /getUserInfoEncryption/, handler: () => ({ body: PROFILE_BODY }) },
  ];
}

function makeClient(routes: Route[], keys = KEYS) {
  const { transport, calls } = makeTransport(routes);
  const store = memorySessionStore(emptySession(newDeviceId()));
  const client = new VwClient({ transport, store, keys, now: () => 1000, sleep: async () => {} });
  return { client, calls, store };
}

describe('VwClient linking', () => {
  it('registers, requests a code, then confirms and loads the profile', async () => {
    const { client, calls } = makeClient(loginRoutes());

    await client.requestCode('98765 43210');
    // The mobile number is DES-encrypted in the register call, never sent in clear.
    const register = calls.find((c) => /registerUser/.test(c.url))!;
    const mobileHex = (register.body as { mobileNo: string }).mobileNo;
    expect(desDecryptHex(mobileHex, KEYS.data)).toBe('9876543210');
    expect(mobileHex).not.toContain('9876543210');

    const profile = await client.confirmCode('123456');
    expect(profile).toMatchObject({ model: 'Virtus', variant: 'Highline', vin: 'VINX' });
    expect(client.isLinked).toBe(true);
  });

  it('rejects malformed numbers and codes without calling the network', async () => {
    const { client, calls } = makeClient(loginRoutes());
    await expect(client.requestCode('123')).rejects.toThrow(CloudError);
    await expect(client.confirmCode('12')).rejects.toThrow(CloudError);
    expect(calls).toHaveLength(0);
  });

  it('surfaces a backend rejection message on a bad code', async () => {
    const routes = loginRoutes().map((r) =>
      /verifyLoginOTPEncryption/.test(r.match.source)
        ? { ...r, handler: () => ({ body: { data: enc({ isSuccessful: false, message: 'Invalid OTP' }) } }) }
        : r
    );
    const { client } = makeClient(routes);
    await client.requestCode('9876543210');
    await expect(client.confirmCode('000000')).rejects.toThrow('Invalid OTP');
  });

  it('keeps the code that was sent when the first send-code reply is lost', async () => {
    let tries = 0;
    const routes = loginRoutes().map((r) =>
      /registerUser/.test(r.match.source)
        ? {
            ...r,
            handler: () => {
              tries += 1;
              if (tries === 1) throw new CloudError('network', 'Fetch request has been canceled');
              return { body: { isSuccessful: false, message: 'Please try again after one minute recently OTP got generated', loginId: 5, userId: 9 } };
            },
          }
        : r
    );
    const { client } = makeClient(routes);
    await client.requestCode('9876543210');
    expect(tries).toBe(2);
    await expect(client.confirmCode('123456')).resolves.toMatchObject({ vin: 'VINX' });
  });

  it('reports when keys are missing', async () => {
    const { client } = makeClient(loginRoutes(), null as never);
    await expect(client.requestCode('9876543210')).rejects.toMatchObject({ kind: 'not_configured' });
  });
});

describe('VwClient telematics', () => {
  const telematicsRoutes: Route[] = [
    ...loginRoutes(),
    { match: /CerenceToken/, handler: () => ({ body: { cerenceToken: 'cer-tok' } }) },
    { match: /end-user\/token/, handler: () => ({ body: { accessToken: 'tele-tok' } }) },
    { match: /\/car\?vin=/, handler: () => ({ body: { cars: [{ _id: 'car-1' }] } }) },
    {
      match: /\/car\/car-1$/,
      handler: () => ({ body: { telemetry: { FuelLevel: { value: 55 }, Odometer: { value: 20000 }, engine: 'OFF' } } }),
    },
  ];

  it('exchanges tokens once and reads telemetry', async () => {
    const { client, calls } = makeClient(telematicsRoutes);
    await client.requestCode('9876543210');
    await client.confirmCode('123456');

    const t = await client.getTelemetry();
    expect(t).toMatchObject({ fuelPct: 55, odometerKm: 20000, source: 'cloud' });

    const second = await client.getTelemetry();
    expect(second.fuelPct).toBe(55);
    // Token exchange (CerenceToken / end-user token / resolve car) happens only once.
    expect(calls.filter((c) => /CerenceToken/.test(c.url))).toHaveLength(1);
    expect(calls.filter((c) => /\/car\?vin=/.test(c.url))).toHaveLength(1);
  });

  it('sets up telematics once when reads run in parallel, and records when the car was connected', async () => {
    const routes = telematicsRoutes.map((r) =>
      /end-user/.test(r.match.source)
        ? { ...r, handler: () => ({ body: { accessToken: 'tele-tok', userInfo: { createDate: '2025-03-14T10:00:00Z' } } }) }
        : r
    );
    const { client, calls } = makeClient(routes);
    await client.requestCode('9876543210');
    await client.confirmCode('123456');

    await Promise.all([client.getTelemetry(), client.getTelemetry(), client.getTelemetry()]);
    expect(calls.filter((c) => /CerenceToken/.test(c.url))).toHaveLength(1);
    expect(calls.filter((c) => /end-user\/token/.test(c.url))).toHaveLength(1);
    expect(client.connectedSince).toBe(Date.parse('2025-03-14T10:00:00Z'));
  });

  it('never requests a trip window wider than the 30-day cap', async () => {
    const spans: number[] = [];
    const routes: Route[] = [
      ...telematicsRoutes,
      {
        match: /\/trips\?/,
        handler: (req) => {
          const u = new URL(req.url);
          spans.push(Number(u.searchParams.get('end_date')) - Number(u.searchParams.get('start_date')));
          return { body: { trips: [] } };
        },
      },
    ];
    const { client } = makeClient(routes);
    await client.requestCode('9876543210');
    await client.confirmCode('123456');

    // 90 days of history: must split into several windows, each <= 2 592 000 s.
    const now = 1_792_718_254_000;
    await client.getTrips(now - 90 * 24 * 3600 * 1000, now);
    expect(spans.length).toBeGreaterThan(1);
    expect(Math.max(...spans)).toBeLessThanOrEqual(2_592_000);
  });

  it('refreshes the telematics token once on a 401', async () => {
    let carHits = 0;
    const routes = telematicsRoutes.map((r) =>
      r.match.source === '\\/car\\/car-1$'
        ? {
            ...r,
            handler: () => {
              carHits++;
              return carHits === 1
                ? { status: 401, body: {} }
                : { body: { telemetry: { FuelLevel: { value: 40 }, engine: 'OFF' } } };
            },
          }
        : r
    );
    const { client, calls } = makeClient(routes);
    await client.requestCode('9876543210');
    await client.confirmCode('123456');

    const t = await client.getTelemetry();
    expect(t.fuelPct).toBe(40);
    // The token was re-minted: a second end-user/token call happened.
    expect(calls.filter((c) => /end-user\/token/.test(c.url)).length).toBe(2);
  });
});

describe('VwClient Skoda car code (Cerence login)', () => {
  const notRegistered: Route = {
    match: /end-user\/token/,
    handler: () => ({ status: 400, body: { errorCode: 1109, message: 'Mobile was not registered.' } }),
  };
  const serviceToken: Route = { match: /CerenceToken/, handler: () => ({ body: { cerenceToken: 'cms-tok' } }) };

  it('links an in-built (eSIM) car when Cerence rejects the number with 1109', async () => {
    const { client, calls, store } = makeClient([
      ...loginRoutes(),
      serviceToken,
      notRegistered,
      { match: /AuthCode\/1\.0\/getAuthCode/, handler: () => ({ body: { data: enc({ authCode: 'AC-1', isSuccessful: true }) } }) },
      { match: /requestaccess\/accessToken/, handler: () => ({ body: {}, headers: { jwttoken: 'Bearer esim-tok-1' } }) },
      { match: /interface\.prod-savwconnect\.com\/V1\/api\/v1\/car\?vin=/, handler: () => ({ body: { cars: [{ _id: 'esim-car' }] } }) },
    ]);
    await client.requestCode('9876543210');
    await client.confirmCode('123456');
    await client.linkTelematics();

    const auth = calls.find((c) => /getAuthCode/.test(c.url))!;
    expect(auth).toBeTruthy();
    const tok = calls.find((c) => /requestaccess\/accessToken/.test(c.url))!;
    expect(tok.body).toMatchObject({ authCode: 'AC-1', mobileNumber: '9876543210', vin: 'VINX' });
    const resolve = calls.find((c) => /interface\.prod-savwconnect\.com\/V1\/api\/v1\/car\?vin=/.test(c.url))!;
    expect(resolve.token).toBe('esim-tok-1');
    expect(await store.load()).toMatchObject({ teleSource: 'inbuilt', teleToken: 'esim-tok-1', carId: 'esim-car' });
  });

  it('reads eSIM telemetry from the in-built host', async () => {
    const { client, calls } = makeClient([
      ...loginRoutes(),
      serviceToken,
      notRegistered,
      { match: /AuthCode\/1\.0\/getAuthCode/, handler: () => ({ body: { data: enc({ authCode: 'AC-1', isSuccessful: true }) } }) },
      { match: /requestaccess\/accessToken/, handler: () => ({ body: {}, headers: { jwttoken: 'Bearer esim-tok-1' } }) },
      { match: /interface\.prod-savwconnect\.com\/V1\/api\/v1\/car\?vin=/, handler: () => ({ body: { cars: [{ _id: 'esim-car' }] } }) },
      {
        match: /interface\.prod-savwconnect\.com\/V1\/api\/v1\/car\/esim-car$/,
        handler: () => ({ body: { telemetry: { fuelLevel: 40 } } }) },
    ]);
    await client.requestCode('9876543210');
    await client.confirmCode('123456');
    await client.getTelemetry();
    expect(calls.some((c) => /interface\.prod-savwconnect\.com\/V1\/api\/v1\/car\/esim-car$/.test(c.url))).toBe(true);
    // No Cerence host call for an in-built car.
    expect(calls.some((c) => /cerenceapi\.com\/api\/v1\/car\//.test(c.url))).toBe(false);
  });

  it('links the car through the Cerence code and renews with the refresh token', async () => {
    let accessCount = 0;
    const { client, calls, store } = makeClient([
      ...loginRoutes(),
      serviceToken,
      notRegistered,
      { match: /end-user\/otp/, handler: () => ({ body: { data: { sessionId: 'sid-1' } } }) },
      {
        match: /end-user\/login/,
        handler: () => ({ body: { loginInfo: { tokenInfo: { accessToken: 'cer-acc-1', refreshToken: 'cer-ref-1' } } } }),
      },
      {
        match: /refresh\/token/,
        handler: () => ({ body: { tokenInfo: { accessToken: `cer-acc-${++accessCount + 1}`, refreshToken: 'cer-ref-2' } } }),
      },
      { match: /\/api\/v1\/car\?vin=/, handler: () => ({ body: { cars: [{ _id: 'car-1' }] } }) },
    ]);
    await client.requestCode('9876543210');
    await client.confirmCode('123456');

    await client.requestTelematicsCode();
    const otp = calls.find((c) => /end-user\/otp/.test(c.url))!;
    expect(otp.body).toEqual({ countryCode: '+91', phoneNumber: '9876543210' });

    await client.confirmTelematicsCode('4321');
    const login = calls.find((c) => /end-user\/login/.test(c.url))!;
    expect(login.body).toMatchObject({ sessionId: 'sid-1', password: '4321', username: 'mobile' });
    const saved = (await store.load())!;
    expect(saved).toMatchObject({ teleSource: 'cerence', teleToken: 'cer-acc-1', teleRefreshToken: 'cer-ref-1', carId: 'car-1' });

    // An expired token is renewed with the refresh token, never through the savwconnect route again.
    saved.teleToken = null;
    await store.save(saved);
    // Drop the in-memory session so the client re-reads the stored one.
    (client as unknown as { session: unknown }).session = null;
    const before = calls.filter((c) => /end-user\/token/.test(c.url)).length;
    await client.linkTelematics();
    expect(calls.filter((c) => /refresh\/token/.test(c.url))).toHaveLength(1);
    expect(calls.filter((c) => /end-user\/token/.test(c.url)).length).toBe(before);
    expect((await store.load())!.teleToken).toBe('cer-acc-2');
  });

  it('asks for the car code again when the refresh token is refused', async () => {
    const { client, store } = makeClient([
      { match: /refresh\/token/, handler: () => ({ status: 401, body: { message: 'expired' } }) },
    ]);
    const s = emptySession(newDeviceId());
    await store.save({ ...s, verified: true, vin: 'VINX', mobile: '9876543210', teleSource: 'cerence', teleRefreshToken: 'old' });
    await expect(client.linkTelematics()).rejects.toMatchObject({ kind: 'telematics_login' });
  });
});
