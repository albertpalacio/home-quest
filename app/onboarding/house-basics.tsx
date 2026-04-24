import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { TextField } from '@/components/ui/TextField';
import { useOnboardingStore } from '@/lib/stores/onboarding-store';

export default function OnboardingHouseBasicsScreen() {
  const { nickname, setHouseBasics, yearBuilt, zip } = useOnboardingStore();
  const [nicknameValue, setNicknameValue] = useState(nickname);
  const [zipValue, setZipValue] = useState(zip);
  const [yearValue, setYearValue] = useState(yearBuilt);

  const currentYear = new Date().getFullYear();
  const zipValid = /^\d{5}$/.test(zipValue);
  const yearValid =
    yearValue.length === 0 ||
    (/^\d{4}$/.test(yearValue) &&
      Number(yearValue) >= 1800 &&
      Number(yearValue) <= currentYear);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F7F7F8' }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 }}>
        <ProgressBar progress={3 / 5} />
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 20,
          paddingBottom: 24,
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
          House basics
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
          Tell us a few details to personalize your quest pool.
        </Text>

        <TextField
          label="Nickname"
          value={nicknameValue}
          onChangeText={setNicknameValue}
          placeholder="The Family House"
        />
        <TextField
          label="ZIP code"
          value={zipValue}
          onChangeText={setZipValue}
          placeholder="33328"
          keyboardType="numeric"
          maxLength={5}
        />
        <TextField
          label="Year built"
          value={yearValue}
          onChangeText={setYearValue}
          placeholder="1973"
          keyboardType="numeric"
          maxLength={4}
        />

        {!yearValid ? (
          <Text
            style={{
              marginTop: 4,
              fontSize: 13,
              color: '#C5391F',
              fontFamily: 'Inter_400Regular',
            }}
          >
            Year must be between 1800 and {currentYear}.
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
          disabled={!zipValid || !yearValid}
          onPress={() => {
            setHouseBasics({
              nickname: nicknameValue,
              zip: zipValue,
              yearBuilt: yearValue,
            });
            router.push('/onboarding/house-features');
          }}
        >
          Continue
        </Button>
      </View>
    </SafeAreaView>
  );
}
