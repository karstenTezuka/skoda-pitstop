import { Stack } from 'expo-router';

export default function GarageStackLayout() {
  return (
    <Stack screenOptions={{ headerLargeTitleEnabled: true, headerTransparent: true }}>
      <Stack.Screen name="index" options={{ title: 'Garage' }} />
      <Stack.Screen name="alerts" options={{ title: 'Alerts', headerLargeTitleEnabled: false }} />
      <Stack.Screen name="fences" options={{ title: 'Geofences & time', headerLargeTitleEnabled: false }} />
    </Stack>
  );
}
