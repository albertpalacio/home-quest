import { useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { userTypeOptions } from '@/lib/constants/onboarding';
import { useOnboardingStore } from '@/lib/stores/onboarding-store';

export default function OnboardingUserTypeScreen() {
  const router = useRouter();
  const { userType, setUserType } = useOnboardingStore();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F7F7F8' }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 }}>
        <ProgressBar progress={2 / 5} />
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
            fontSize: 28,
            color: '#0F1116',
            letterSpacing: -0.5,
            lineHeight: 34,
          }}
        >
          Where are you in your home journey?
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
          Pick what best describes your current season.
        </Text>

        <View>
          {userTypeOptions.map((option) => (
            <Pressable
              key={option.key}
              onPress={() => setUserType(option.key)}
              style={{
                backgroundColor:
                  userType === option.key ? '#EAF0FE' : '#FFFFFF',
                borderWidth: 1.5,
                borderColor: userType === option.key ? '#2F5FE0' : '#E8E8EA',
                borderRadius: 12,
                padding: 16,
                marginBottom: 12,
                minHeight: 80,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <Text style={{ fontSize: 28 }}>
                {option.key === 'just_moved_in'
                  ? '🔑'
                  : option.key === 'settling_routines'
                    ? '🏡'
                    : '🔍'}
              </Text>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 16,
                    color: '#0F1116',
                    fontFamily: 'Inter_600SemiBold',
                    marginBottom: 2,
                  }}
                >
                  {option.label}
                </Text>
                <Text
                  style={{
                    fontSize: 13,
                    color: '#5C6170',
                    fontFamily: 'Inter_400Regular',
                    lineHeight: 18,
                  }}
                >
                  {option.key === 'just_moved_in'
                    ? 'Closed recently. Figuring out what needs doing.'
                    : option.key === 'settling_routines'
                      ? 'Lived here a while. Ready to track things properly.'
                      : 'Cosmetic on top, unknown underneath. Need a plan.'}
                </Text>
              </View>
              {userType === option.key ? (
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: '#2F5FE0',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      color: '#FFFFFF',
                      fontSize: 13,
                      fontFamily: 'Inter_700Bold',
                    }}
                  >
                    ✓
                  </Text>
                </View>
              ) : null}
            </Pressable>
          ))}
        </View>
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
          disabled={!userType}
          onPress={() => router.push('/onboarding/house-basics')}
        >
          Continue
        </Button>
      </View>
    </SafeAreaView>
  );
}
