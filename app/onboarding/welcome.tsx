import { useRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';

export default function OnboardingWelcomeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F7F7F8' }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 }}>
        <ProgressBar progress={1 / 5} />
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 20,
          paddingBottom: 24,
        }}
      >
        <Text
          style={{
            fontFamily: 'Inter_700Bold',
            fontSize: 32,
            color: '#0F1116',
            letterSpacing: -0.5,
            lineHeight: 34,
          }}
        >
          Welcome to Home Quest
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
          Build your property profile and generate your first quests.
        </Text>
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
          onPress={() => router.push('/onboarding/user-type')}
        >
          Continue
        </Button>
      </View>
    </SafeAreaView>
  );
}
