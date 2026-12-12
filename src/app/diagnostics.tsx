import { router, Stack } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';

import { clearRecords, getRecords, subscribeRecords } from '@/cloud/diagnostics';
import { formatTime } from '@/domain/format';
import { Row, Section } from '@/ui/list';
import { EmptyState } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { spacing, useTheme } from '@/ui/theme';

/** Shows the last few decoded cloud responses (personal data masked) for verifying field names. */
export default function DiagnosticsScreen() {
  const theme = useTheme();
  const records = useSyncExternalStore(subscribeRecords, getRecords);

  function shareAll() {
    const text = records.map((r) => `${r.label} [${r.status}]\n${JSON.stringify(r.body, null, 2)}`).join('\n\n');
    Share.share({ message: text });
  }

  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Stack.Screen
        options={{
          title: 'Cloud diagnostics',
          headerRight: () => (
            <Pressable accessibilityRole="button" hitSlop={12} onPress={() => router.back()}>
              <AppText variant="headline" color="blue">
                Done
              </AppText>
            </Pressable>
          ),
        }}
      />

      <AppText variant="footnote" color="secondaryLabel" style={styles.intro}>
        The most recent responses from Volkswagen’s servers, with VIN, phone, location and tokens masked. Share this when
        reporting a problem after Volkswagen changes its service.
      </AppText>

      {records.length > 0 ? (
        <Section>
          <Row icon="square.and.arrow.up" title="Share captured responses" onPress={shareAll} />
          <Row icon="trash" title="Clear" destructive onPress={clearRecords} />
        </Section>
      ) : null}

      {records.length === 0 ? (
        <EmptyState title="Nothing captured yet" message="Responses appear here after the app syncs with your Volkswagen account." />
      ) : (
        records.map((r, i) => (
          <View key={`${r.ts}-${i}`} style={[styles.card, { backgroundColor: theme.card }]}>
            <View style={styles.cardHeader}>
              <AppText variant="headline">{r.label}</AppText>
              <AppText variant="footnote" color={r.status >= 200 && r.status < 300 ? 'green' : 'red'} tabular>
                {r.status} · {formatTime(r.ts)}
              </AppText>
            </View>
            <AppText variant="caption" color="secondaryLabel" style={styles.json}>
              {JSON.stringify(r.body, null, 2)}
            </AppText>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxl * 2,
  },
  intro: {
    paddingHorizontal: spacing.xs,
  },
  card: {
    borderRadius: 16,
    borderCurve: 'continuous',
    padding: spacing.md,
    gap: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  json: {
    fontFamily: Platform.select({ ios: 'ui-monospace', default: 'monospace' }),
  },
});
