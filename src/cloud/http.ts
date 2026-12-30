import { BRAND, CLIENT, REQUEST_TIMEOUT_MS } from './config';
import { desDecryptHex, desEncryptHex, isHex } from './des';
import { CloudError } from './errors';

export interface HttpRequest {
  method: 'GET' | 'POST' | 'PUT';
  url: string;
  body?: string;
  /** Bearer token (without the "Bearer " prefix). */
  token?: string;
  /** Overrides the default request timeout. */
  timeoutMs?: number;
}

export interface HttpResponse {
  status: number;
  text: string;
  headers: { get(name: string): string | null };
}

/** Injected so tests can replay recorded responses without a network. */
export type Transport = (req: HttpRequest) => Promise<HttpResponse>;

export const fetchTransport: Transport = async ({ method, url, body, token, timeoutMs }) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs ?? REQUEST_TIMEOUT_MS);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': CLIENT.userAgent,
    brand: BRAND,
  };
  if (body != null) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const res = await fetch(url, { method, headers, body, signal: controller.signal });
    return { status: res.status, text: await res.text(), headers: res.headers };
  } catch (e) {
    throw new CloudError('network', e instanceof Error ? e.message : 'Network error');
  } finally {
    clearTimeout(timer);
  }
};

export type Json = Record<string, unknown>;

/** Called with every decoded response, for the diagnostics screen. */
export type ResponseTap = (label: string, status: number, body: unknown) => void;

export interface HttpContext {
  transport: Transport;
  tap?: ResponseTap;
}

function parseJson(text: string): Json {
  try {
    const v: unknown = JSON.parse(text);
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {};
  } catch {
    return {};
  }
}

/** Maps HTTP-level failures to CloudError; returns the parsed body otherwise. */
function check(label: string, res: HttpResponse, body: Json): Json {
  if (res.status === 401 || res.status === 403) {
    throw new CloudError('auth', `${label}: HTTP ${res.status}`, { status: res.status });
  }
  if (res.status === 429) {
    const retry = Number(res.headers.get('Retry-After'));
    throw new CloudError('rate_limited', `${label}: rate limited`, {
      status: 429,
      retryAfterS: Number.isFinite(retry) && retry > 0 ? retry : undefined,
    });
  }
  if (res.status < 200 || res.status >= 300) {
    const msg = typeof body.message === 'string' && body.message ? body.message : `HTTP ${res.status}`;
    throw new CloudError(res.status >= 500 ? 'network' : 'unexpected', `${label}: ${msg}`, { status: res.status });
  }
  return body;
}

export async function requestJson(ctx: HttpContext, label: string, req: HttpRequest): Promise<Json> {
  const res = await ctx.transport(req);
  const body = parseJson(res.text);
  ctx.tap?.(label, res.status, body);
  return check(label, res, body);
}

/**
 * Like requestJson, but also returns a named response header. The in-built (eSIM) token endpoint
 * returns an empty body and puts the Bearer in the `jwttoken` header, so the body alone isn't enough.
 */
export async function requestWithHeader(
  ctx: HttpContext,
  label: string,
  req: HttpRequest,
  headerName: string
): Promise<{ body: Json; header: string | null }> {
  const res = await ctx.transport(req);
  const body = parseJson(res.text);
  ctx.tap?.(label, res.status, { ...body, [`_header_${headerName}`]: res.headers.get(headerName) ? 'present' : 'absent' });
  const checked = check(label, res, body);
  return { body: checked, header: res.headers.get(headerName) };
}

/**
 * Encrypted call: payload → {"rqt": DES-hex}; response {"data": DES-hex} → object.
 * Tries the expected key first, then the other one (the backend isn't consistent).
 */
export async function requestEncrypted(
  ctx: HttpContext,
  label: string,
  url: string,
  payload: Json,
  keys: { request: string; response: string; fallback: string },
  token?: string
): Promise<Json> {
  const body = JSON.stringify({ rqt: desEncryptHex(JSON.stringify(payload), keys.request) });
  const res = await ctx.transport({ method: 'POST', url, body, token });
  const outer = parseJson(res.text);
  const hex = [outer.data, outer.encryptedResponse, outer.response].find((v): v is string => typeof v === 'string' && isHex(v));
  let decoded: Json | null = null;
  if (hex) {
    for (const key of [keys.response, keys.fallback]) {
      try {
        const parsed = parseJson(desDecryptHex(hex, key));
        if (Object.keys(parsed).length > 0) {
          decoded = parsed;
          break;
        }
      } catch {
        // wrong key: try the next one
      }
    }
    if (!decoded) {
      ctx.tap?.(label, res.status, { _decryptFailed: true });
      check(label, res, outer);
      throw new CloudError('unexpected', `${label}: response did not decrypt`, { status: res.status });
    }
  }
  const result = decoded ?? outer;
  ctx.tap?.(label, res.status, result);
  return check(label, res, result);
}
