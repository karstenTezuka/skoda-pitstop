export type CloudErrorKind =
  /** No connection, DNS failure, timeout. */
  | 'network'
  /** Token rejected; a fresh token or a new login is needed. */
  | 'auth'
  /** HTTP 429 or similar. Back off; never retry the OTP login automatically. */
  | 'rate_limited'
  /** The server said no in its own words (e.g. wrong OTP). */
  | 'rejected'
  /** Response didn't decrypt or didn't have the expected shape: the API may have changed. */
  | 'unexpected'
  /** Keys missing from .env.local. */
  | 'not_configured'
  /** No session; the owner needs to sign in. */
  | 'signed_out';

export class CloudError extends Error {
  readonly kind: CloudErrorKind;
  readonly status?: number;
  /** Seconds to wait before retrying, when the server said so. */
  readonly retryAfterS?: number;

  constructor(kind: CloudErrorKind, message: string, opts: { status?: number; retryAfterS?: number } = {}) {
    super(message);
    this.name = 'CloudError';
    this.kind = kind;
    this.status = opts.status;
    this.retryAfterS = opts.retryAfterS;
  }
}

/** Short, owner-facing explanation for any error thrown by the cloud client. */
export function describeCloudError(e: unknown): string {
  if (!(e instanceof CloudError)) return e instanceof Error ? e.message : String(e);
  switch (e.kind) {
    case 'network':
      return 'Can’t reach Volkswagen right now. Check your connection.';
    case 'auth':
      return 'Your Volkswagen session expired. Sign in again to keep your car up to date.';
    case 'rate_limited':
      return `Volkswagen is limiting requests.${e.retryAfterS ? ` Try again in ${Math.ceil(e.retryAfterS / 60)} min.` : ' Try again later.'}`;
    case 'rejected':
      return e.message;
    case 'unexpected':
      return 'Volkswagen sent an unexpected response. Their service may have changed.';
    case 'not_configured':
      return __DEV__
        ? 'Cloud keys are missing. Run `node scripts/fetch-vw-keys.mjs` and restart the dev server.'
        : 'This build of Pitstop can’t reach Volkswagen. Install the latest version.';
    case 'signed_out':
      return 'Not signed in to My Volkswagen.';
  }
}
