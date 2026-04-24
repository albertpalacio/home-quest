import { Redirect, Stack } from 'expo-router';

import { useSession } from '@/lib/context/session-context';

export default function OnboardingLayout() {
  const { onboardingComplete } = useSession();

  if (onboardingComplete) {
    return <Redirect href="/(tabs)" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
