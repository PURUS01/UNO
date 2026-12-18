import { Redirect } from 'expo-router';

import { getProfile } from '@/lib/profile';

// First launch goes to the name screen; after that, straight to Home.
export default function Index() {
  return <Redirect href={getProfile() ? '/home' : '/welcome'} />;
}
