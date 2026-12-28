import { useEffect, useState } from 'react';

import { vwClient } from '@/cloud/provider';
import { View, StyleSheet } from 'react-native';

import { formatKm, formatSince } from '@/domain/format';
import { compass, freshness, trailKm } from '@/domain/live';
import { useCar } from '@/hub/car-store';
import { useNow } from '@/hub/hooks';
import { useLive } from '@/hub/live-store';
import { useSettings } from '@/hub/settings-store';
import type { GeoPoint } from '@/model/types';
import { Card } from '@/ui/card';
import { SwitchField } from '@/ui/form';
import { Section, Row } from '@/ui/list';
import { MAPS_AVAILABLE, MapView } from '@/ui/map-view';
import { openDirections } from '@/ui/maps';
import { MAP_MISSING_TEXT } from '@/ui/trip-map';
import { Metric } from '@/ui/metric';
import { Pill } from '@/ui/pill';
import { EmptyState, Grid, GridItem, Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { radius, spacing, useTheme } from '@/ui/theme';

const STATE_LABEL = { off: 'Off', connecting: 'Connecting…', live: 'Connected', reconnecting: 'Reconnecting…', closed: 'Disconnected' } as const;

/** Close enough to follow the car street by street. */
const FOLLOW_ZOOM = 15.5;

/** Where the car is now (live from the hub while it reports), with the trail of the current drive. */
export default function TrackScreen() {
  const theme = useTheme();
  const now = useNow(5_000);
  const state = useLive((s) => s.state);
  const liveError = useLive((s) => s.error);
  // The eSIM push feed isn't wired up yet; say so calmly instead of a red socket error.
  const feedUnavailable = state === 'closed' && vwClient().isInbuilt;
  const pushes = useLive((s) => s.pushes);
  const fixes = useLive((s) => s.fixes);
  const position = useLive((s) => s.position);
  const trail = useLive((s) => s.trail);
  const parking = useCar((s) => s.snapshot?.parking ?? null);
  const engineOn = useCar((s) => (s.live ?? s.snapshot?.telemetry)?.engineOn ?? false);
  const linked = useCar((s) => s.linked);
  const demoMode = useSettings((s) => s.demoMode);
  const privacy = useSettings((s) => s.privacyMode);
  const [follow, setFollow] = useState(true);

  // Fallback while driving: if the live feed gives no position, ask for one every 30 s.
  useEffect(() => {
    if (demoMode || !linked || !engineOn) return;
    const poll = async () => {
      const last = useLive.getState().position;
      if (last && Date.now() - last.ts < 45_000) return;
      try {
        const { telemetry, position: fix } = await vwClient().getLiveStatus();
        if (telemetry) useCar.setState({ live: telemetry });
        if (fix) useLive.getState().addFix(fix);
      } catch {
        // Offline or rate-limited: the next tick tries again.
      }
    };
    poll();
    const timer = setInterval(poll, 30_000);
    return () => clearInterval(timer);
  }, [demoMode, linked, engineOn]);

  const fresh = freshness(position?.ts ?? null, now);
  // Live fix when there is one, else where the car was last parked.
  const car: GeoPoint | null = position ?? parking?.location ?? null;
  const km = trailKm(trail);

  if (!linked && !demoMode) {
    return (
      <Screen>
        <EmptyState title="Live tracking unavailable" message="Sign in with your MySkoda account to follow your car live." />
      </Screen>
    );
  }

  const status = position
    ? fresh
    : state === 'connecting' || state === 'reconnecting'
      ? { label: 'Connecting…', live: false }
      : { label: engineOn ? 'Waiting for the car’s position' : 'Parked', live: false };

  return (
    <Screen>
      <View style={styles.statusRow}>
        <Pill label={status.label} color={status.live ? 'green' : 'gray'} icon={status.live ? 'dot.radiowaves.left.and.right' : 'location'} />
        {demoMode ? <Pill label="Demo" color="purple" icon="sparkles" /> : null}
      </View>

      {privacy ? (
        <Card>
          <AppText variant="subhead" color="secondaryLabel">
            The map is hidden in privacy mode.
          </AppText>
        </Card>
      ) : car && MAPS_AVAILABLE ? (
        <View style={[styles.map, { backgroundColor: theme.fillTertiary }]}>
          <MapView
            camera={follow ? { center: car, zoom: FOLLOW_ZOOM } : undefined}
            markers={[
              {
                point: car,
                title: position ? 'Your car' : 'Parked here',
                icon: position ? 'car.fill' : 'parkingsign',
                tint: position ? theme.blue : theme.gray,
              },
            ]}
            lines={trail.length >= 2 ? [{ points: trail, color: theme.blue, width: 5 }] : []}
            traffic
            compass
          />
        </View>
      ) : (
        <Card>
          <AppText variant="subhead" color="secondaryLabel">
            {car ? MAP_MISSING_TEXT : 'No position yet. It appears once the car reports one.'}
          </AppText>
        </Card>
      )}

      <Grid>
        <GridItem>
          <Card title="Speed" icon="speedometer" tint="blue">
            <Metric
              size="small"
              value={position?.speedKmh != null && fresh.live ? String(Math.round(position.speedKmh)) : '—'}
              unit="km/h"
              caption={compass(position?.heading ?? null) ? `Heading ${compass(position?.heading ?? null)}` : 'Heading unknown'}
            />
          </Card>
        </GridItem>
        <GridItem>
          <Card title="This drive" icon="point.topleft.down.to.point.bottomright.curvepath" tint="teal">
            <Metric
              size="small"
              value={trail.length >= 2 ? formatKm(km, 1) : '—'}
              unit="km"
              caption={trail.length >= 2 ? `Tracked since ${formatSince(trail[0].ts, now)} ago` : 'Starts when the car moves'}
            />
          </Card>
        </GridItem>
      </Grid>

      {!demoMode ? (
        <Section header="Live feed">
          <Row
            title="Connection"
            value={feedUnavailable ? 'Not available' : STATE_LABEL[state]}
            valueColor={state === 'live' ? 'green' : state === 'closed' && !feedUnavailable ? 'red' : 'secondaryLabel'}
            subtitle={
              feedUnavailable
                ? 'Second-by-second updates aren’t connected for eSIM cars yet. Data refreshes when you open the app or pull down.'
                : liveError ??
              (state === 'live'
                ? pushes === 0
                  ? engineOn
                    ? 'No updates yet. They usually start within a minute of driving.'
                    : 'Waiting for the car to start.'
                  : `${pushes} update${pushes === 1 ? '' : 's'}, ${fixes} with a position`
                : undefined)
            }
          />
        </Section>
      ) : null}

      <Section footer="Live while Skoda Pitstop is open and the car is reporting; Skoda’s service sends updates every few seconds to a minute. Positions stay on this phone and the trail clears when the engine stops.">
        <SwitchField label="Follow the car" value={follow} onValueChange={setFollow} />
        {car && !privacy ? (
          <Row icon="figure.walk" iconBackground="blue" title="Walking directions to the car" chevron onPress={() => openDirections(car)} />
        ) : null}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  statusRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  map: {
    height: 360,
    borderRadius: radius.tile,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
});
