import { Redirect } from 'expo-router';

import { useSession } from '@/lib/context/session-context';

export default function IndexRoute() {
  const { onboardingComplete } = useSession();

  return (
    <Redirect href={onboardingComplete ? '/(tabs)' : '/onboarding/welcome'} />
  );
}
