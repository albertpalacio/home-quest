import { useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { houseFeatureOptions } from '@/lib/constants/onboarding';
import { useOnboardingStore } from '@/lib/stores/onboarding-store';

export default function OnboardingHouseFeaturesScreen() {
  const router = useRouter();
  const { features, setFeatures } = useOnboardingStore();

  const toggleFeature = (featureKey: string) => {
    if (features.includes(featureKey)) {
      setFeatures(features.filter((feature) => feature !== featureKey));
      return;
    }

    setFeatures([...features, featureKey]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F7F7F8' }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 }}>
        <ProgressBar progress={4 / 5} />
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
          House features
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
          Select every feature that applies.
        </Text>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {houseFeatureOptions.map((option) => (
            <View key={option.key} style={{ width: '48%' }}>
              <Pressable
                onPress={() => toggleFeature(option.key)}
                style={{
                  backgroundColor: features.includes(option.key)
                    ? '#EAF0FE'
                    : '#FFFFFF',
                  borderWidth: 1.5,
                  borderColor: features.includes(option.key)
                    ? '#2F5FE0'
                    : '#E8E8EA',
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
                  {option.key === 'pool'
                    ? '🏊'
                    : option.key === 'garage'
                      ? '🚗'
                      : option.key === 'yard'
                        ? '🌳'
                        : option.key === 'attic'
                          ? '📦'
                          : option.key === 'fireplace'
                            ? '🔥'
                            : '💧'}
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
                    {`Track ${option.label.toLowerCase()} condition and maintenance.`}
                  </Text>
                </View>
                {features.includes(option.key) ? (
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
            </View>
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
          onPress={() => router.push('/onboarding/ready')}
        >
          Continue
        </Button>
      </View>
    </SafeAreaView>
  );
}
