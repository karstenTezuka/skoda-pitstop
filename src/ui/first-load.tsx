import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { getRecords } from '@/cloud/diagnostics';
import { useCar, useSignedIn } from '@/hub/car-store';

import { AppText } from './text';
import { spacing, useTheme } from './theme';

/**
 * Covers the whole app while there is nothing real to show: before the saved
 * session has been read, and, once signed in, until the first sync or stored
 * history arrives. If that first sync fails with nothing cached, says so and
 * offers a retry instead of showing empty screens.
 */
export function FirstLoad() {
  const theme = useTheme();
  const signedIn = useSignedIn();
  const sessionChecked = useCar((s) => s.sessionChecked);
  const hydrated = useCar((s) => s.hydrated);
  const hasData = useCar((s) => s.snapshot != null);
  const status = useCar((s) => s.status);
  const error = useCar((s) => s.error);
  const refresh = useCar((s) => s.refresh);
  const [showDetails, setShowDetails] = useState(false);

  const booting = !sessionChecked;
  const waiting = signedIn && !hasData;
  if (!booting && !waiting) return null;

  const failed = !booting && hydrated && status === 'error';

  return (
    <View style={[StyleSheet.absoluteFill, styles.root, { backgroundColor: theme.background }]}>
      {failed ? (
        <>
          <AppText variant="title3" align="center">
            Couldn’t load your car
          </AppText>
          <AppText variant="subhead" color="secondaryLabel" align="center">
            {error ?? 'Something went wrong.'}
          </AppText>
          <Pressable accessibilityRole="button" hitSlop={12} onPress={refresh} style={styles.action}>
            <AppText variant="headline" color="blue">
              Try again
            </AppText>
          </Pressable>
          {/* This overlay hides Garage and its diagnostics screen, so show the (masked) responses here. */}
          <Pressable accessibilityRole="button" hitSlop={12} onPress={() => setShowDetails((v) => !v)}>
            <AppText variant="subhead" color="blue">
              {showDetails ? 'Hide details' : 'Show details'}
            </AppText>
          </Pressable>
          {showDetails ? (
            <ScrollView style={styles.details}>
              <AppText variant="caption" color="secondaryLabel" selectable>
                {getRecords()
                  .map((r) => `${r.label} [${r.status}]\n${JSON.stringify(r.body, null, 2)}`)
                  .join('\n\n') || 'No responses captured.'}
              </AppText>
            </ScrollView>
          ) : null}
        </>
      ) : (
        <View accessibilityRole="progressbar" accessibilityLabel="Loading your car" style={styles.center}>
          <ActivityIndicator size="large" color={theme.secondaryLabel} />
          {booting ? null : (
            <AppText variant="subhead" color="secondaryLabel" align="center">
              Loading your car…
            </AppText>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  center: {
    alignItems: 'center',
    gap: spacing.md,
  },
  action: {
    marginTop: spacing.md,
  },
  details: {
    alignSelf: 'stretch',
    maxHeight: '55%',
  },
});
