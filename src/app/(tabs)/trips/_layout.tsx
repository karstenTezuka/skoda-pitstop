import { router, Stack } from 'expo-router';
import { Icon } from '@/ui/icon';
import { Pressable, StyleSheet, View } from 'react-native';

import { useUnreadAlerts } from '@/hub/use-unread-alerts';
import { AppText } from '@/ui/text';
import { useTheme } from '@/ui/theme';

export default function TripsStackLayout() {
  const theme = useTheme();
  return (
    <Stack screenOptions={{ headerLargeTitleEnabled: true, headerTransparent: true }}>
      <Stack.Screen
        name="index"
        options={{
          title: 'Journal',
          headerRight: () => (
            <View style={styles.buttons}>
              <AlertsButton />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Insights"
                style={styles.button}
                onPress={() => router.push('/trips/insights')}>
                <Icon name="chart.xyaxis.line" size={20} tintColor={theme.blue} weight="semibold" />
              </Pressable>
            </View>
          ),
        }}
      />
      <Stack.Screen name="[id]" options={{ title: 'Trip', headerLargeTitleEnabled: false }} />
      <Stack.Screen name="insights" options={{ title: 'Insights', headerLargeTitleEnabled: false }} />
      <Stack.Screen name="alerts" options={{ title: 'Alerts', headerLargeTitleEnabled: false }} />
    </Stack>
  );
}

/** The bell, with a red count of alerts since the feed was last opened. */
function AlertsButton() {
  const theme = useTheme();
  const unread = useUnreadAlerts();
  const label = unread > 0 ? `Alerts, ${unread} new` : 'Alerts';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} style={styles.button} onPress={() => router.push('/trips/alerts')}>
      <Icon name={unread > 0 ? 'bell.badge' : 'bell'} size={20} tintColor={theme.blue} weight="semibold" />
      {unread > 0 ? (
        <AppText variant="caption2" weight="700" style={[styles.count, { backgroundColor: theme.red }]}>
          {unread > 9 ? '9+' : String(unread)}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Two 36 pt targets with a little inset, so the glass capsule has even padding around both icons.
  buttons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 4,
  },
  button: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    position: 'absolute',
    top: 2,
    right: 0,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    overflow: 'hidden',
    color: '#FFFFFF', // on the red count dot
    textAlign: 'center',
    lineHeight: 16,
  },
});
