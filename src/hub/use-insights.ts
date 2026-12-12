import { useMemo } from 'react';

import {
  busiestDay,
  byDayOfWeek,
  commuteSummary,
  economyTrend,
  frequentRoutes,
  fuelPriceHistory,
  monthlyDistance,
  weeklyEconomy,
} from '@/domain/insights';

import { useFilteredTrips, useLogEntries } from './hooks';
import { useSettings } from './settings-store';

/** All insights derived from the loaded trips and fills. Empty when there's no data. */
export function useInsights() {
  const trips = useFilteredTrips();
  const tankL = useSettings((s) => s.tankL);
  const { fills } = useLogEntries();

  return useMemo(() => {
    const t = trips ?? [];
    const economy = weeklyEconomy(t, tankL);
    return {
      hasData: t.length > 0,
      routes: frequentRoutes(t, 5),
      weekday: byDayOfWeek(t),
      busiest: busiestDay(t),
      economy,
      economyTrend: economyTrend(economy),
      prices: fuelPriceHistory(fills),
      commute: commuteSummary(t),
      months: monthlyDistance(t),
    };
  }, [trips, tankL, fills]);
}
