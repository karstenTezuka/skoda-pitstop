import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';

import { groupRuns, ROUTINE_TYPES, type Alert } from '@/domain/alerts';
import { formatDayHeading, formatTime } from '@/domain/format';
import { startOfDay } from '@/domain/trips';
import { useCar } from '@/hub/car-store';
import { useNow } from '@/hub/hooks';
import { useSettings } from '@/hub/settings-store';
import { useAlerts } from '@/hub/use-alerts';
import type { CarEventType } from '@/model/types';
import { EVENT_META } from '@/ui/event-meta';
import { Chips } from '@/ui/form';
import { Row, Section } from '@/ui/list';
import { openPlace } from '@/ui/maps';
import { setAppBadge } from '@/notify/notifications';
import { EmptyState, Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';

type Filter = 'all' | CarEventType;

/** Days of alerts listed; older ones stay in storage. */
const LIST_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;
/** Routine on/off events stay out of All (they'd bury real alerts) but keep their own chips. */
const ROUTINE: readonly CarEventType[] = ROUTINE_TYPES;

export default function AlertsScreen() {
  const now = useNow(60_000);
  const alerts = useAlerts();
  const status = useCar((s) => s.status);
  const refresh = useCar((s) => s.refresh);
  const privacy = useSettings((s) => s.privacyMode);
  const acknowledged = useSettings((s) => s.acknowledgedAlerts);
  const [filter, setFilter] = useState<Filter>('all');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Opening the feed reads everything in it: clears the bell and the app icon badge.
  useEffect(() => {
    useSettings.getState().update({ alertsSeenTs: Date.now() });
    setAppBadge(0);
  }, []);

  const recent = useMemo(() => alerts.filter((a) => a.ts > now - LIST_DAYS * DAY && a.ts <= now), [alerts, now]);
  const options = useMemo(() => {
    // Alert types first, then the routine engine chips at the end.
    const present = new Set(recent.map((a) => a.type));
    const types = [...[...present].filter((t) => !ROUTINE.includes(t)), ...ROUTINE.filter((t) => present.has(t))];
    return [{ value: 'all' as Filter, label: 'All' }, ...types.map((t) => ({ value: t as Filter, label: EVENT_META[t].label }))];
  }, [recent]);
  const days = useMemo(
    () => groupByDay(recent.filter((a) => (filter === 'all' ? !ROUTINE.includes(a.type) : a.type === filter))),
    [recent, filter]
  );

  function open(a: Alert) {
    if (a.tripId) router.push(`/trips/${a.tripId}`);
    else if (a.location && !privacy) openPlace(a.location);
  }

  return (
    <Screen refreshing={status === 'syncing'} onRefresh={refresh}>
      {options.length > 2 ? <Chips options={options} value={filter} onChange={setFilter} /> : null}
      {days.length === 0 ? (
        <EmptyState
          title="No alerts"
          message={filter === 'all' ? `No alerts in the last ${LIST_DAYS} days.` : `Nothing in the last ${LIST_DAYS} days.`}
        />
      ) : (
        days.map(([dayTs, list]) => (
          <Section key={dayTs} header={formatDayHeading(dayTs, now)}>
            {groupRuns(list).flatMap((run) => {
              const meta = EVENT_META[run.type];
              const single = run.alerts.length === 1;
              const isOpen = expanded.has(run.id);
              const row = (a: Alert, key: string, extra?: string) => {
                const opens = Boolean(a.tripId || (a.location && !privacy));
                return (
                  <Row
                    key={key}
                    icon={meta.icon}
                    iconBackground={meta.color}
                    title={extra ?? a.title}
                    subtitle={[formatTime(a.ts), a.detail, a.id in acknowledged ? 'You said that was you' : null, a.origin === 'pitstop' ? 'by Skoda Pitstop' : null].filter(Boolean).join(' · ')}
                    chevron={opens}
                    onPress={opens ? () => open(a) : undefined}
                  />
                );
              };
              if (single) return [row(run.alerts[0], run.id)];
              // A burst on one drive: one summary row; tap to show each one.
              const summary = (
                <Row
                  key={run.id}
                  icon={meta.icon}
                  iconBackground={meta.color}
                  title={`${run.alerts[0].title} ×${run.alerts.length}`}
                  subtitle={[`${formatTime(run.firstTs)} – ${formatTime(run.lastTs)}`, run.alerts.find((a) => a.detail)?.detail, isOpen ? 'Tap to hide' : 'Tap to show each'].filter(Boolean).join(' · ')}
                  onPress={() => toggle(run.id)}
                />
              );
              return isOpen ? [summary, ...run.alerts.map((a) => row(a, `${run.id}:${a.id}`))] : [summary];
            })}
          </Section>
        ))
      )}
      <AppText variant="footnote" color="secondaryLabel" align="center">
        Alerts marked “by Skoda Pitstop” are worked out on this phone from trips and readings; the rest come from your car.
      </AppText>
    </Screen>
  );
}

function groupByDay(alerts: Alert[]): [number, Alert[]][] {
  const map = new Map<number, Alert[]>();
  for (const a of alerts) {
    const day = startOfDay(a.ts);
    map.set(day, [...(map.get(day) ?? []), a]);
  }
  return [...map.entries()].sort(([a], [b]) => b - a);
}
