import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DEMO_TICK_MS } from '@/hub/use-demo-drive';
import { useDrivingNow } from '@/hub/use-driving-now';
import { DrivingNowCard } from '@/ui/drive-cluster';
import { spacing } from '@/ui/theme';

/** Full-screen instrument cluster, opened from the Driving now card. */
export default function ClusterScreen() {
  const data = useDrivingNow();

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.body}>
        {data ? <DrivingNowCard {...data} onCollapse={() => router.back()} smoothingMs={DEMO_TICK_MS} /> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#000000',
  },
  body: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
});
