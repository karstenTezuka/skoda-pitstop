import { router, Stack } from 'expo-router';
import { Icon } from '@/ui/icon';
import { Pressable } from 'react-native';

import { useTheme } from '@/ui/theme';

export default function LogbookStackLayout() {
  const theme = useTheme();
  return (
    <Stack screenOptions={{ headerLargeTitleEnabled: true, headerTransparent: true }}>
      <Stack.Screen
        name="index"
        options={{
          title: 'Logbook',
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add entry"
              hitSlop={12}
              onPress={() => router.push('/add-entry')}>
              <Icon name="plus" size={20} tintColor={theme.blue} weight="semibold" />
            </Pressable>
          ),
        }}
      />
    </Stack>
  );
}
