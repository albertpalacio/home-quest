import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { createProperty } from '@/lib/api/properties';
import {
  estimateStarterQuestCount,
  generateStarterQuests,
} from '@/lib/api/quests';
import { useSession } from '@/lib/context/session-context';
import { useOnboardingStore } from '@/lib/stores/onboarding-store';
import { inferClimateZone } from '@/lib/utils/climate';

export default function OnboardingReadyScreen() {
  const { userId, setOnboardingComplete } = useSession();
  const { features, nickname, reset, userType, yearBuilt, zip } =
    useOnboardingStore();

  const climateZone = inferClimateZone(zip || '00000');
  const parsedYearBuilt = yearBuilt ? Number.parseInt(yearBuilt, 10) : null;

  const starterQuestCountQuery = useQuery({
    queryKey: ['starter-quest-count', climateZone, parsedYearBuilt, features],
    queryFn: () =>
      estimateStarterQuestCount({
        climateZone,
        yearBuilt: parsedYearBuilt,
        features,
      }),
  });

  const completeOnboardingMutation = useMutation({
    mutationFn: async () => {
      if (!userType) {
        throw new Error('User type is required.');
      }

      const property = await createProperty({
        userId,
        userType,
        nickname: nickname.trim() || 'My Home',
        zip,
        yearBuilt,
        climateZone,
        selectedFeatures: features,
      });

      await generateStarterQuests(property.id, features);

      await setOnboardingComplete(true);
      reset();
    },
    onSuccess: () => {
      router.replace('/(tabs)');
    },
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F7F7F8' }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 }}>
        <ProgressBar progress={1} />
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 20,
          paddingBottom: 24,
          gap: 12,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <Text
          style={{
            fontFamily: 'Inter_700Bold',
            fontSize: 28,
            color: '#0F1116',
            letterSpacing: -0.5,
            lineHeight: 34,
          }}
        >
          Your logbook is ready
        </Text>
        <Text
          style={{
            fontFamily: 'Inter_400Regular',
            fontSize: 15,
            color: '#5C6170',
            lineHeight: 22,
            marginTop: 8,
            marginBottom: 28,
          }}
        >
          We&apos;ve prepared your starter quests based on your answers.
        </Text>

        <Card>
          <Text
            style={{
              fontSize: 16,
              color: '#0F1116',
              fontFamily: 'Inter_600SemiBold',
            }}
          >
            {starterQuestCountQuery.data ?? 12} starter quests ready
          </Text>
        </Card>
        <Card>
          <Text
            style={{
              fontSize: 16,
              color: '#0F1116',
              fontFamily: 'Inter_600SemiBold',
            }}
          >
            4 recurring tasks scheduled
          </Text>
        </Card>
        <Card>
          <Text
            style={{
              fontSize: 16,
              color: '#0F1116',
              fontFamily: 'Inter_600SemiBold',
            }}
          >
            Hurricane prep available for your ZIP
          </Text>
        </Card>

        {completeOnboardingMutation.error ? (
          <Text
            style={{
              marginTop: 8,
              fontSize: 13,
              color: '#C5391F',
              fontFamily: 'Inter_400Regular',
            }}
          >
            {completeOnboardingMutation.error.message}
          </Text>
        ) : null}
      </ScrollView>
      <View
        style={{
          padding: 20,
          borderTopWidth: 1,
          borderTopColor: '#E8E8EA',
          backgroundColor: '#F7F7F8',
        }}
      >
        <Button
          variant="primary"
          size="lg"
          fullWidth
          disabled={
            completeOnboardingMutation.isPending ||
            !userType ||
            !/^\d{5}$/.test(zip)
          }
          onPress={() => completeOnboardingMutation.mutate()}
        >
          {completeOnboardingMutation.isPending
            ? 'Creating your quests...'
            : 'Open my logbook'}
        </Button>
      </View>
    </SafeAreaView>
  );
}
