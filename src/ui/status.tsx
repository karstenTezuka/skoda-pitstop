import { Icon } from '@/ui/icon';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { formatAge } from '@/domain/format';
import { useCar } from '@/hub/car-store';
import { useNow } from '@/hub/hooks';

import { AppText } from './text';
import { radius, spacing, useTheme } from './theme';

/** Full-screen first load: spinner, title and a line of context. */
export function LoadingState({ title, message }: { title: string; message?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.loading} accessibilityRole="progressbar" accessibilityLabel={title}>
      <ActivityIndicator size="large" color={theme.secondaryLabel} />
      <AppText variant="headline" align="center">
        {title}
      </AppText>
      {message ? (
        <AppText variant="subhead" color="secondaryLabel" align="center">
          {message}
        </AppText>
      ) : null}
    </View>
  );
}

/**
 * Shown above a screen's content when the last refresh failed but older data is
 * still on screen: says why, how old the data is, and offers a retry.
 */
export function SyncBanner() {
  const theme = useTheme();
  const now = useNow(30_000);
  const status = useCar((s) => s.status);
  const error = useCar((s) => s.error);
  const lastSyncTs = useCar((s) => s.lastSyncTs);
  const hasData = useCar((s) => s.snapshot != null);
  const refresh = useCar((s) => s.refresh);
  if (status !== 'error' || !hasData) return null;
  return (
    <View style={[styles.banner, { backgroundColor: theme.card, borderColor: theme.orange }]} accessibilityRole="alert">
      <Icon name="exclamationmark.triangle.fill" size={18} tintColor={theme.orange} />
      <View style={styles.bannerText}>
        <AppText variant="subhead" weight="600">
          Couldn’t refresh
        </AppText>
        <AppText variant="footnote" color="secondaryLabel">
          {error ?? 'Something went wrong.'}
          {lastSyncTs ? ` Showing data from ${formatAge(lastSyncTs, now)}.` : ''}
        </AppText>
      </View>
      <Pressable accessibilityRole="button" hitSlop={10} onPress={refresh}>
        <AppText variant="subhead" weight="600" color="blue">
          Try again
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    paddingVertical: spacing.xxl * 2,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    gap: spacing.md,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.control,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  bannerText: {
    flex: 1,
    gap: 2,
  },
});
