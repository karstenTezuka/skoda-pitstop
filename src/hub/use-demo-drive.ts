import { useEffect } from 'react';
import { AppState } from 'react-native';

import { demoDriveSample } from '@/domain/demo-drive';
import { DEMO_ROUTE, pointAlong } from '@/domain/live';

import { useCar } from './car-store';
import { useLive } from './live-store';
import { useSettings } from './settings-store';

export const DEMO_TICK_MS = 1_000;

/**
 * In demo mode, plays a simulated drive into the live telemetry once a second
 * so the speed and RPM gauges can be seen moving. Mock data only; never touches
 * a real snapshot.
 */
export function useDemoDrive(): void {
  const demoMode = useSettings((s) => s.demoMode);

  useEffect(() => {
    if (!demoMode) return;
    const startedAt = Date.now();
    let odometerKm: number | null = null;
    let drivenKm = 0;
    useLive.getState().setState('live');
    const tick = () => {
      const { snapshot, sourceId } = useCar.getState();
      if (!snapshot || sourceId !== 'mock' || AppState.currentState !== 'active') return;
      const now = Date.now();
      const s = demoDriveSample(now - startedAt);
      // Advance the odometer by the distance covered this tick so trip distance moves too.
      const startKm = snapshot.telemetry.odometerKm;
      odometerKm = (odometerKm ?? startKm ?? 0) + (s.speedKmh * DEMO_TICK_MS) / 3_600_000;
      // Move a pretend car round the demo loop at the simulated speed, for the live map.
      drivenKm += (s.speedKmh * DEMO_TICK_MS) / 3_600_000;
      const p = pointAlong(DEMO_ROUTE, drivenKm);
      useLive.getState().addFix({ lat: p.lat, lon: p.lon, heading: p.heading, speedKmh: s.speedKmh, ts: now });
      useCar.setState({
        live: {
          ...snapshot.telemetry,
          ts: now,
          engineOn: true,
          speedKmh: s.speedKmh,
          rpm: s.rpm,
          engineLoadPct: s.engineLoadPct,
          odometerKm: startKm != null ? odometerKm : null,
          // Alternator charging, as it would be with the engine running.
          batteryV: 14.1,
        },
      });
    };
    tick();
    const timer = setInterval(tick, DEMO_TICK_MS);
    return () => {
      clearInterval(timer);
      useCar.setState({ live: null });
      useLive.setState({ state: 'off', position: null, trail: [], pushes: 0, fixes: 0 });
    };
  }, [demoMode]);
}
