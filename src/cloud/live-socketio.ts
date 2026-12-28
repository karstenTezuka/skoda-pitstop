/**
 * In-built (eSIM) live feed: Socket.IO v2 at socket.prod-savwconnect.com, path /realsync/socket/socket.io.
 * On connect the app emits `{enableRealTimeSync: true}` and listens for `carStatus` pushes. The Bearer
 * token rides as the `token` and `authorization` query params. From the MySkoda Plus app
 * (ui/telematics/service, io.socket client). We only listen; the only thing sent is enableRealTimeSync.
 */
import io from 'socket.io-client';

import { INBUILT_LIVE_NAMESPACE } from './config';
import { recordResponse } from './diagnostics';
import type { LiveConnection, LiveHandlers, LiveHubAccess } from './live';
import { mapLiveStatus } from './mappers';

/** Diagnostics keep the first few pushes (sanitised) so real field names can be checked. */
let recorded = 0;
/** Record only the first connect failure, so a down feed doesn't spam diagnostics. */
let failureRecorded = false;

export async function connectLiveSocketIO(access: LiveHubAccess, handlers: LiveHandlers): Promise<LiveConnection> {
  const token = await access.token();
  // The app connects io() to https://socket.prod-savwconnect.com/realsync/socket/ (namespace in the path)
  // with socket.io's default mount path; the Bearer rides as token + authorization query params.
  const socket = io(`${access.url}${INBUILT_LIVE_NAMESPACE}`, {
    transports: ['websocket', 'polling'],
    query: { token, authorization: `Bearer ${token}` },
    reconnection: true,
    reconnectionDelay: 5000,
    reconnectionDelayMax: 60000,
    timeout: 20000,
    autoConnect: true,
  });

  const onCarStatus = (body: unknown) => {
    if (recorded++ < 3) recordResponse('live: carStatus', 200, body);
    handlers.onStatus(mapLiveStatus(body, Date.now()));
  };

  socket.on('connect', () => {
    // Ask the server to start pushing real-time updates for this car.
    socket.emit('enableRealTimeSync', { enableRealTimeSync: true });
    handlers.onState('live');
  });
  socket.on('carStatus', onCarStatus);
  socket.on('reconnecting', () => handlers.onState('reconnecting'));
  socket.on('reconnect', () => handlers.onState('live'));
  socket.on('disconnect', () => handlers.onState('closed'));
  socket.on('connect_error', async (e: unknown) => {
    const message = e instanceof Error ? e.message : String(e);
    if (/401|unauthori[sz]ed/i.test(message)) await access.onRejected();
    if (!failureRecorded) {
      failureRecorded = true;
      recordResponse('live: connect failed', 0, { message });
    }
    handlers.onState('closed', message);
  });

  handlers.onState('connecting');
  return {
    stop: async () => {
      socket.off('carStatus', onCarStatus);
      socket.close();
    },
  };
}

/** For tests. */
export function resetSocketIoRecording(): void {
  recorded = 0;
  failureRecorded = false;
}
