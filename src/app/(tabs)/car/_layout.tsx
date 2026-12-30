import { Stack } from 'expo-router';

import { vehicleInfo } from '@/domain/vehicle';
import { useCar } from '@/hub/car-store';

export default function CarStackLayout() {
  const profile = useCar((s) => s.snapshot?.profile);
  const title = vehicleInfo(profile).displayName;
  return (
    <Stack screenOptions={{ headerLargeTitleEnabled: true, headerTransparent: true }}>
      <Stack.Screen name="index" options={{ title }} />
      <Stack.Screen name="fuel" options={{ title: 'Fuel history', headerLargeTitleEnabled: false }} />
      <Stack.Screen name="parking" options={{ title: 'Parking history', headerLargeTitleEnabled: false }} />
      <Stack.Screen name="track" options={{ title: 'Live location', headerLargeTitleEnabled: false }} />
      <Stack.Screen name="warnings" options={{ title: 'Warning lights', headerLargeTitleEnabled: false }} />
      <Stack.Screen name="warning/[id]" options={{ title: 'Warning light', headerLargeTitleEnabled: false }} />
    </Stack>
  );
}
