import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useCar } from './car-store';
import { useSettings } from './settings-store';

/** Gentle poll while the app is open and linked (telematics data changes slowly). */
const POLL_MS = 2 * 60 * 1000;

/**
 * Refreshes car data when the app returns to the foreground, and polls at a
 * low rate while it stays open. Does nothing in demo mode or when not linked.
 */
export function useAutoRefresh(): void {
  useEffect(() => {
    const canSync = () => useSettings.getState().demoMode || useCar.getState().linked;

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && canSync()) useCar.getState().refresh();
    });

    const timer = setInterval(() => {
      if (AppState.currentState === 'active' && canSync()) useCar.getState().refresh();
    }, POLL_MS);

    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);
}
