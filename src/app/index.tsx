import { Redirect } from 'expo-router';

import { useSignedIn } from '@/hub/car-store';

/** Signed in, the app opens on the Car tab; otherwise on the sign-in screen. */
export default function Index() {
  return <Redirect href={useSignedIn() ? '/car' : '/connect'} />;
}
