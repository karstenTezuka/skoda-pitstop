/**
 * Keeps the last few decoded responses, with personal data masked, so the
 * owner can check real field names and units (plan §2, C1) and share a screenshot.
 */
export interface ResponseRecord {
  label: string;
  status: number;
  ts: number;
  body: unknown;
}

const LIMIT = 20;
const SENSITIVE = /vin|mobile|phone|contact|token|email|mail|name|address|imei|registration|engineno|otp|lat|lon|deviceid|userid|loginid|carid|licence|installation|sfdc|_id$|^id$/i;

let records: ResponseRecord[] = [];
const listeners = new Set<() => void>();

/** Masks values under sensitive keys and long opaque strings; keeps numbers and structure. */
export function sanitize(value: unknown, key = ''): unknown {
  if (SENSITIVE.test(key)) {
    if (value == null || typeof value === 'boolean') return value;
    if (typeof value === 'object') return Array.isArray(value) ? `[${value.length} masked]` : '{masked}';
    return '•••';
  }
  if (Array.isArray(value)) {
    // A few items are enough to see the shape.
    const head = value.slice(0, 3).map((v) => sanitize(v));
    return value.length > 3 ? [...head, `… ${value.length - 3} more`] : head;
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, sanitize(v, k)]));
  }
  if (typeof value === 'string' && value.length > 40 && /^[A-Za-z0-9+/=._-]+$/.test(value)) return '•••';
  return value;
}

export function recordResponse(label: string, status: number, body: unknown): void {
  records = [{ label, status, ts: Date.now(), body: sanitize(body) }, ...records].slice(0, LIMIT);
  listeners.forEach((l) => l());
}

export function getRecords(): ResponseRecord[] {
  return records;
}

export function subscribeRecords(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function clearRecords(): void {
  records = [];
  listeners.forEach((l) => l());
}
