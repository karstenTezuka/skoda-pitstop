import { useEffect } from 'react';
import { AppState } from 'react-native';

import { connectLive, type LiveConnection } from '@/cloud/live';
import { connectLiveSocketIO } from '@/cloud/live-socketio';
import { vwClient } from '@/cloud/provider';

import { useCar } from './car-store';
import { useLive } from './live-store';
import { useSettings } from './settings-store';

/**
 * Keeps the live hub connected while the app is open and the VW account is
 * linked; disconnects in the background (iOS won't keep the socket anyway).
 * Live telemetry drives the cluster and Live Activity through `useCar.live`;
 * positions build the live map's trail. Off in demo mode.
 */
export function useLiveFeed(): void {
  const linked = useCar((s) => s.linked);
  const demoMode = useSettings((s) => s.demoMode);

  useEffect(() => {
    if (!linked || demoMode) return;
    let connection: LiveConnection | null = null;
    let cancelled = false;
    let lastEventSync = 0;

    const start = async () => {
      if (connection || cancelled) return;
      try {
        const access = await vwClient().liveHub();
        if (cancelled) return;
        // In-built (eSIM) cars push over Socket.IO; dongle/Cerence cars over SignalR.
        const connect = access.kind === 'socketio' ? connectLiveSocketIO : connectLive;
        connection = await connect(access, {
          onState: (state, error) => useLive.getState().setState(state, error),
          onStatus: ({ telemetry, position }) => {
            useLive.getState().countPush();
            if (telemetry) useCar.setState({ live: telemetry });
            if (position) useLive.getState().addFix(position);
            // Engine off: the drive is over, start the next trail fresh.
            if (telemetry && !telemetry.engineOn) useLive.getState().clearTrail();
          },
          // New events (engine off, alerts): pull a normal sync, at most once a minute.
          onEvents: () => {
            const now = Date.now();
            if (now - lastEventSync < 60_000) return;
            lastEventSync = now;
            useCar.getState().refresh();
          },
        });
        if (cancelled) await connection.stop();
      } catch {
        connection = null;
      }
    };
    const stop = async () => {
      const c = connection;
      connection = null;
      useCar.setState({ live: null });
      useLive.getState().setState('off');
      await c?.stop().catch(() => {});
    };

    if (AppState.currentState === 'active') start();
    const sub = AppState.addEventListener('change', (s) => (s === 'active' ? start() : stop()));
    return () => {
      cancelled = true;
      sub.remove();
      stop();
    };
  }, [linked, demoMode]);
}
