/** Builds the one shared VwClient, wiring real keys, Keychain storage and the diagnostics tap. */
import { loadKeys } from './config';
import { recordResponse } from './diagnostics';
import { VwClient } from './client';
import { fetchTransport } from './http';
import { keychainSessionStore } from './session';

let client: VwClient | null = null;

export function vwClient(): VwClient {
  if (!client) {
    client = new VwClient({
      transport: fetchTransport,
      store: keychainSessionStore,
      keys: loadKeys(),
      tap: recordResponse,
    });
  }
  return client;
}

/** Drops the in-memory client (after sign-out) so the next call reloads a clean session. */
export function resetVwClient(): void {
  client = null;
}
