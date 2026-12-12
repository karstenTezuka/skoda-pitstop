import { Stack, useLocalSearchParams } from 'expo-router';
import { Icon } from '@/ui/icon';
import { StyleSheet, View } from 'react-native';

import { WARNING_GUIDE } from '@/domain/warning-guide';
import { warningLamps } from '@/domain/warnings';
import { useTelemetry } from '@/hub/hooks';
import { Card } from '@/ui/card';
import { Pill } from '@/ui/pill';
import { EmptyState, Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { spacing, useTheme } from '@/ui/theme';
import { LAMP_COLOUR, SEVERITY_LABEL } from '@/ui/warning-meta';

export default function WarningLightScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const telemetry = useTelemetry();
  const entry = WARNING_GUIDE.find((e) => e.id === id);

  if (!entry) {
    return (
      <Screen>
        <EmptyState title="Light not found" message="It may have been renamed." />
      </Screen>
    );
  }

  const lit = entry.lamp != null && telemetry != null && warningLamps(telemetry).some((l) => l.id === entry.lamp && l.on);
  const colour = LAMP_COLOUR[entry.colour];

  return (
    <Screen>
      <Stack.Screen options={{ title: entry.name }} />
      <Card>
        <View style={styles.hero}>
          <Icon name={entry.symbol} size={56} tintColor={theme[colour]} />
          <View style={styles.flex}>
            <AppText variant="title2">{entry.name}</AppText>
            <View style={styles.pills}>
              <Pill label={SEVERITY_LABEL[entry.severity]} color={colour} />
              {lit ? <Pill label="On now" color="red" icon="exclamationmark.circle.fill" /> : null}
            </View>
          </View>
        </View>
      </Card>
      <Card title="What it means" icon="info.circle.fill" tint="blue">
        <AppText variant="body">{entry.meaning}</AppText>
      </Card>
      <Card title="What to do" icon="checkmark.circle.fill" tint={entry.severity === 'critical' ? 'red' : 'green'}>
        <AppText variant="body">{entry.action}</AppText>
      </Card>
      <AppText variant="footnote" color="secondaryLabel" align="center">
        General guidance. Check your owner’s manual, and if in doubt, stop safely and call for help.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  flex: {
    flex: 1,
    gap: spacing.sm,
  },
  pills: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
