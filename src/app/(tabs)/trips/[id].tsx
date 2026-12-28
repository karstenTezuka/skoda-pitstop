import { Stack, useLocalSearchParams } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { formatDate, formatDuration, formatKm, formatTime } from '@/domain/format';
import { tripCostPaise, tripFuelL, tripKmPerL } from '@/domain/fuel';
import { formatPaise } from '@/domain/money';
import { vwClient } from '@/cloud/provider';
import { lengthMismatch } from '@/domain/route';
import { tripNarrative } from '@/domain/journal';
import { purposeOf, routeLabel, tripEvents } from '@/domain/trips';
import { useCar } from '@/hub/car-store';
import { useLog } from '@/hub/log-store';
import { useTripRoute } from '@/hub/use-trip-route';
import { useSettings } from '@/hub/settings-store';
import type { CarEventType, Trip, TripPurpose } from '@/model/types';
import { Card } from '@/ui/card';
import { Icon } from '@/ui/icon';
import { pick } from '@/ui/journal';
import { RingGauge } from '@/ui/charts';
import { Row, Section } from '@/ui/list';
import { openRoute } from '@/ui/maps';
import { Metric } from '@/ui/metric';
import { EmptyState, Grid, GridItem, Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { EVENT_META } from '@/ui/event-meta';
import { TripMap } from '@/ui/trip-map';
import { radius, SERIF, softOf, spacing, useTheme } from '@/ui/theme';

const DRIVING_ROWS: [CarEventType, (t: Trip) => number | null][] = [
  ['speeding', (t) => t.speedings],
  ['sudden_brake', (t) => t.suddenBrakes],
  ['sudden_accel', (t) => t.suddenAccels],
  ['sharp_turn', (t) => t.sharpTurns],
];

export default function TripDetailScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const trip = useCar((s) => s.snapshot?.trips.find((t) => t.id === id));
  const events = useCar((s) => s.snapshot?.events);
  const tankL = useSettings((s) => s.tankL);
  const pricePaise = useSettings((s) => s.fuelPricePaise);
  const privacy = useSettings((s) => s.privacyMode);
  const purposes = useLog((s) => s.tripPurposes);
  const setTripPurpose = useLog((s) => s.setTripPurpose);
  const { route, loading: routeLoading } = useTripRoute(trip, !privacy);
  // When the trip has no start or end point, the recorded GPS path still knows where it began and ended.
  const gps = route?.kind === 'gps' ? route.points : null;
  const hasPoint = (p: { lat: number; lon: number }) => p.lat !== 0 || p.lon !== 0;
  const mapStart = trip && !hasPoint(trip.start) && gps ? gps[0] : trip?.start;
  const mapEnd = trip && !hasPoint(trip.end) && gps ? gps[gps.length - 1] : trip?.end;

  if (!trip) {
    return (
      <Screen>
        <EmptyState title="Trip not found" message="It may be older than the data currently loaded." />
      </Screen>
    );
  }

  const litres = tripFuelL(trip, tankL);
  const kmPerL = tripKmPerL(trip, tankL);
  const cost = tripCostPaise(trip, tankL, pricePaise);
  const totalS = trip.drivingS + trip.idleS;
  const score = trip.driverScore;
  const pins = events ? tripEvents(trip, events).filter((e) => e.location) : [];
  const scoreColor = score == null ? theme.gray : score >= 80 ? theme.green : score >= 65 ? theme.orange : theme.red;

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Trip' }} />

      <View style={styles.header}>
        <View style={styles.flex}>
          <AppText variant="title2" numberOfLines={2} style={{ fontFamily: SERIF }}>
            {routeLabel(trip, privacy)}
          </AppText>
          <AppText variant="subhead" color="secondaryLabel" tabular>
            {formatDate(trip.startTs)} · {formatTime(trip.startTs)} – {formatTime(trip.endTs)}
          </AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Trip purpose: ${purposeOf(trip, purposes)}. Change.`}
          onPress={() =>
            pick<TripPurpose>(
              'Trip purpose',
              [
                { value: 'personal', label: 'Personal' },
                { value: 'business', label: 'Business' },
              ],
              (v) => {
                setTripPurpose(trip.id, v);
                // Mirror the tag to the car's account so the MySkoda app shows the same; the local tag stands if this fails.
                if (trip.source === 'cloud') vwClient().setTripTag(trip.id, v).catch(() => {});
              }
            )
          }
          style={[styles.purposeChip, { backgroundColor: softOf(theme, 'blue') }]}>
          <AppText variant="subhead" weight="600" color="blue">
            {purposeOf(trip, purposes) === 'business' ? 'Business' : 'Personal'}
          </AppText>
          <Icon name="chevron.down" size={10} tintColor={theme.blue} weight="bold" />
        </Pressable>
      </View>

      {!privacy ? (
        <View style={styles.mapBlock}>
          <TripMap
            start={mapStart ?? trip.start}
            end={mapEnd ?? trip.end}
            pins={pins}
            route={route && route.kind !== 'straight' ? route.points : undefined}
          />
          <AppText variant="footnote" color="secondaryLabel" style={styles.mapNote}>
            {routeLoading
              ? 'Finding the route…'
              : route?.kind === 'gps'
                ? `The route your car recorded (${formatKm(route.distanceKm, 1)} km of GPS track).`
                : route?.kind === 'road'
                ? `Road route estimated by Apple Maps (est.): ${formatKm(route.distanceKm, 1)} km${
                    lengthMismatch(route.distanceKm, trip.distanceKm) <= 0.1 ? ', close to the ' : ' vs '
                  }${formatKm(trip.distanceKm, 1)} km your car logged. Skoda records only where trips start and end.`
                : Platform.OS === 'ios'
                  ? 'Straight line from start to end: no road route available right now.'
                  : 'Straight line from start to end. Skoda records only where trips start and end.'}
          </AppText>
        </View>
      ) : null}

      <View style={[styles.story, { backgroundColor: theme.card }]}>
        <AppText variant="title3" style={{ fontFamily: SERIF, lineHeight: 28 }}>
          {tripNarrative(trip, formatDuration(totalS))}
        </AppText>
        <View style={styles.heroRow}>
          <Metric value={formatKm(trip.distanceKm, 1)} unit="km" caption={formatDuration(totalS)} />
          <RingGauge progress={(score ?? 0) / 100} color={scoreColor} size={84} strokeWidth={9}>
            <AppText variant="headline" tabular>
              {score ?? '—'}
            </AppText>
            <AppText variant="caption2" color="secondaryLabel">
              score
            </AppText>
          </RingGauge>
        </View>
      </View>

      <Grid>
        <GridItem>
          <Card title="Speed" icon="speedometer" tint="blue">
            <Metric size="small" value={String(trip.avgSpeedKmh)} unit="km/h" caption={`Average · max ${trip.maxSpeedKmh}`} />
          </Card>
        </GridItem>
        <GridItem>
          <Card title="Economy" icon="leaf.fill" tint="green">
            <Metric
              size="small"
              value={kmPerL ? kmPerL.toFixed(1) : '—'}
              unit="km/l"
              kind={kmPerL ? 'estimated' : undefined}
              caption={litres ? `${litres.toFixed(2)} L used` : 'Too short to measure'}
            />
          </Card>
        </GridItem>
        <GridItem>
          <Card title="Cost" icon="indianrupeesign.circle.fill" tint="orange">
            <Metric size="small" value={cost != null ? formatPaise(cost) : '—'} kind={cost != null ? 'estimated' : undefined} caption={`At ${formatPaise(pricePaise)}/L`} />
          </Card>
        </GridItem>
        <GridItem>
          <Card title="Idling" icon="hourglass" tint="pink">
            <Metric size="small" value={formatDuration(trip.idleS)} caption={`${totalS > 0 ? Math.round((trip.idleS / totalS) * 100) : 0}% of the trip`} />
          </Card>
        </GridItem>
      </Grid>

      <Section
        header="Driving events"
        footer={pins.length > 0 && !privacy ? 'Coloured dots on the map show where events with a location happened.' : undefined}>
        {DRIVING_ROWS.map(([type, count]) => {
          const n = count(trip);
          return (
            <Row
              key={type}
              icon={EVENT_META[type].icon}
              iconBackground={n ? EVENT_META[type].color : 'gray'}
              title={EVENT_META[type].label}
              value={n == null ? 'Not reported' : `${n}×`}
              valueColor={n ? 'label' : 'secondaryLabel'}
            />
          );
        })}
      </Section>

      <Section header="Details">
        <Row title="Driving time" value={formatDuration(trip.drivingS)} />
        {trip.startFuelPct != null && trip.endFuelPct != null ? (
          <Row title="Fuel" value={`${Math.round(trip.startFuelPct)}% → ${Math.round(trip.endFuelPct)}%`} />
        ) : null}
        {trip.startOdometerKm != null && trip.endOdometerKm != null ? (
          <Row title="Odometer" value={`${formatKm(trip.startOdometerKm)} → ${formatKm(trip.endOdometerKm)}`} />
        ) : null}
      </Section>

      {!privacy ? (
        <Section footer={`Opens the start and end points in ${Platform.OS === 'ios' ? 'Apple Maps' : 'your maps app'}.`}>
          <Row
            icon="map.fill"
            iconBackground="blue"
            title="View in Maps"
            chevron
            onPress={() => openRoute(trip.start, trip.end)}
          />
        </Section>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  purposeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
  },
  story: {
    borderRadius: radius.card,
    borderCurve: 'continuous',
    padding: spacing.lg,
    gap: spacing.md,
  },
  mapBlock: {
    gap: spacing.sm,
  },
  mapNote: {
    paddingHorizontal: spacing.lg,
  },
  purpose: {
    padding: spacing.sm,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
});
