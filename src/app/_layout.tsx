import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Appearance, Pressable, Text, useColorScheme, View } from 'react-native';

import { vwClient } from '@/cloud/provider';
import { FEATURES } from '@/config/features';
import { useAutoRefresh } from '@/hub/use-auto-refresh';
import { useCar, useSignedIn } from '@/hub/car-store';
import { useDemoDrive } from '@/hub/use-demo-drive';
import { useLiveFeed } from '@/hub/use-live-feed';
import { usePlaceLabels } from '@/hub/use-place-labels';
import { useSettings } from '@/hub/settings-store';
// Side-effect import: defines the background task at module scope (required by TaskManager).
import { registerBackgroundSync } from '@/notify/background';
import { useAlertNotifications } from '@/notify/use-alert-notifications';
import { useNotificationTaps } from '@/notify/use-notification-taps';
import { useReminderNotifications } from '@/notify/use-reminder-notifications';
import { useDriveActivity } from '@/drive/use-drive-activity';
import { FirstLoad } from '@/ui/first-load';
import { PromptHost } from '@/ui/prompt';
import { useTheme } from '@/ui/theme';
import { usePublishWidgets } from '@/widgets/use-publish-widgets';

/** Shown instead of a blank app if a screen crashes; "Try again" re-renders it. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 32, gap: 12, backgroundColor: '#000' }}>
      <Text style={{ color: '#fff', fontSize: 22, fontWeight: '600', textAlign: 'center' }}>Something went wrong</Text>
      <Text style={{ color: 'rgba(235,235,245,0.6)', fontSize: 15, textAlign: 'center' }}>{error.message}</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={{ marginTop: 12, alignSelf: 'center' }}>
        <Text style={{ color: '#0A84FF', fontSize: 17, fontWeight: '600' }}>Try again</Text>
      </Pressable>
    </View>
  );
}

export default function RootLayout() {
  // Auto follows the phone; Light or Dark (Garage › Appearance) overrides it for the whole app.
  const appearance = useSettings((s) => s.appearance);
  useEffect(() => {
    Appearance.setColorScheme(appearance === 'auto' ? 'unspecified' : appearance);
  }, [appearance]);
  const colorScheme = useColorScheme();
  useAutoRefresh();
  useReminderNotifications();
  useAlertNotifications();
  useNotificationTaps();
  usePublishWidgets(FEATURES.widgets);
  useDriveActivity(FEATURES.liveActivity);
  useDemoDrive();
  usePlaceLabels();
  useLiveFeed();
  const signedIn = useSignedIn();
  const background = useTheme().background;

  // The window behind the app (Android's navigation bar area, keyboard gaps) follows light/dark.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(background).catch(() => {});
  }, [background]);

  useEffect(() => {
    // Read the saved VW session and saved settings first, so the first sync knows
    // whether there is an account; until then FirstLoad covers the app.
    let cancelled = false;
    const settingsReady = new Promise<void>((resolve) => {
      if (useSettings.persist.hasHydrated()) resolve();
      else useSettings.persist.onFinishHydration(() => resolve());
    });
    const session = vwClient()
      .getSession()
      .then(() => vwClient().isLinked)
      .catch(() => false);

    Promise.all([session, settingsReady]).then(async ([linked]) => {
      if (cancelled) return;
      if (linked) registerBackgroundSync();
      // Stored history first: with a cache the app opens straight onto it.
      if (linked) await useCar.getState().hydrate();
      else useCar.setState({ hydrated: true });
      useCar.setState({ linked, sessionChecked: true });
      useCar.getState().refresh();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        {/* Car data only with a working VW session; otherwise the sign-in screen is the whole app. */}
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="add-entry" options={{ presentation: 'modal', title: 'New Entry' }} />
          <Stack.Screen name="fence" options={{ presentation: 'modal' }} />
          <Stack.Screen name="trend/[kind]" options={{ headerBackTitle: 'Back' }} />
          <Stack.Screen name="diagnostics" options={{ presentation: 'modal' }} />
          <Stack.Screen name="cluster" options={{ presentation: 'fullScreenModal', headerShown: false, animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="connect" options={{ headerShown: false, gestureEnabled: false, animation: 'fade' }} />
        </Stack.Protected>
      </Stack>
      <FirstLoad />
      <PromptHost />
    </ThemeProvider>
  );
}
