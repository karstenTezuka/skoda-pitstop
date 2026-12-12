/**
 * The live hub: SignalR over WebSocket at /api/v1/car/{carId}, pushing
 * `carStatus` (telemetry plus location) and `events` while the car reports.
 * We only listen; nothing is ever sent.
 */
import { HubConnectionBuilder, HubConnectionState, LogLevel, type HubConnection } from '@microsoft/signalr';

import type { CarEvent } from '@/model/types';

import { recordResponse } from './diagnostics';
import { mapEvents, mapLiveStatus, type LiveStatus } from './mappers';

export interface LiveHandlers {
  onStatus(status: LiveStatus): void;
  onEvents(events: CarEvent[]): void;
  onState(state: 'connecting' | 'live' | 'reconnecting' | 'closed', error?: string): void;
}

export interface LiveHubAccess {
  url: string;
  token: () => Promise<string>;
  onRejected: () => Promise<void>;
}

/** Wait between reconnect attempts, ms; then every 60 s while the app stays open. */
const RETRY_MS = [0, 2_000, 10_000, 30_000];

export interface LiveConnection {
  stop(): Promise<void>;
}

/** Diagnostics keep the first few pushes of each kind (sanitised) so real field names can be checked. */
let recorded = { carStatus: 0, events: 0 };

export async function connectLive(access: LiveHubAccess, handlers: LiveHandlers): Promise<LiveConnection> {
  const connection: HubConnection = new HubConnectionBuilder()
    // Library defaults (negotiate, then WebSocket).
    .withUrl(access.url, { accessTokenFactory: access.token })
    .withAutomaticReconnect({ nextRetryDelayInMilliseconds: (ctx) => RETRY_MS[ctx.previousRetryCount] ?? 60_000 })
    .configureLogging(LogLevel.None)
    .build();

  connection.on('carStatus', (body: unknown) => {
    if (recorded.carStatus++ < 3) recordResponse('live: carStatus', 200, body);
    handlers.onStatus(mapLiveStatus(body, Date.now()));
  });
  // Not documented; listen in case positions arrive under another name, and record what turns up.
  for (const name of ['location', 'position', 'carLocation', 'carPosition', 'status', 'telemetry']) {
    connection.on(name, (body: unknown) => {
      recordResponse(`live: ${name}`, 200, body);
      handlers.onStatus(mapLiveStatus(body, Date.now()));
    });
  }
  connection.on('events', (body: unknown) => {
    if (recorded.events++ < 3) recordResponse('live: events', 200, body);
    const list = Array.isArray(body) ? body : body && typeof body === 'object' && Array.isArray((body as { events?: unknown }).events) ? (body as { events: unknown[] }).events : [body];
    handlers.onEvents(mapEvents({ events: list }));
  });
  connection.onreconnecting(() => handlers.onState('reconnecting'));
  connection.onreconnected(() => handlers.onState('live'));
  connection.onclose((e) => handlers.onState('closed', e?.message));

  handlers.onState('connecting');
  try {
    await connection.start();
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    // An expired token surfaces as 401; drop it so the next attempt mints a new one.
    if (/401|unauthori[sz]ed/i.test(message)) await access.onRejected();
    recordResponse('live: connect failed', 0, { message });
    handlers.onState('closed', message);
    throw e;
  }
  recordResponse('live: connected', 101, { state: connection.state });
  handlers.onState('live');
  return {
    stop: async () => {
      if (connection.state !== HubConnectionState.Disconnected) await connection.stop();
    },
  };
}

/** For tests. */
export function resetLiveRecording(): void {
  recorded = { carStatus: 0, events: 0 };
}
