import { useMutation, useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/Button';
import { LinearCard } from '@/components/ui/LinearCard';
import { Text } from '@/components/ui/Text';
import { deleteAllUserData, exportAllUserDataAsJson } from '@/lib/api/account';
import { graphiteTheme } from '@/lib/constants/theme';
import { useSession } from '@/lib/context/session-context';
import {
  getQuestRemindersEnabled,
  setQuestRemindersEnabled,
} from '@/lib/settings/reminders';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { userId, resetSession } = useSession();
  const [remindersEnabled, setRemindersEnabled] = useState(true);

  const exportMutation = useMutation({
    mutationFn: exportAllUserDataAsJson,
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await deleteAllUserData({ userId });
      await resetSession();
      await queryClient.clear();
      router.replace('/onboarding/welcome');
    },
  });

  const version = Constants.expoConfig?.version ?? '1.0.0';

  useEffect(() => {
    let alive = true;

    const load = async () => {
      const enabled = await getQuestRemindersEnabled();
      if (alive) {
        setRemindersEnabled(enabled);
      }
    };

    void load();

    return () => {
      alive = false;
    };
  }, []);

  return (
    <View
      className="flex-1"
      style={{ backgroundColor: graphiteTheme.bg, paddingTop: insets.top }}
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 20, gap: 12 }}
      >
        <Text
          style={{
            color: graphiteTheme.text,
            fontSize: 24,
            fontFamily: 'Inter_600SemiBold',
          }}
        >
          Settings
        </Text>

        <LinearCard
          className="rounded-lg border p-3"
          onPress={() => router.push('/(tabs)/house')}
        >
          <Text
            style={{ color: graphiteTheme.text, fontFamily: 'Inter_500Medium' }}
          >
            Edit house
          </Text>
        </LinearCard>

        <LinearCard
          className="rounded-lg border p-3"
          onPress={() => router.push('/achievements')}
        >
          <Text
            style={{ color: graphiteTheme.text, fontFamily: 'Inter_500Medium' }}
          >
            Achievements
          </Text>
        </LinearCard>

        <LinearCard className="rounded-lg border p-3">
          <View className="flex-row items-center justify-between">
            <View className="mr-3 flex-1">
              <Text
                style={{
                  color: graphiteTheme.text,
                  fontFamily: 'Inter_500Medium',
                }}
              >
                Quest reminders
              </Text>
              <Text className="mt-1" style={{ color: graphiteTheme.textMuted }}>
                Get a nudge before due tasks.
              </Text>
            </View>

            <Switch
              onValueChange={(value) => {
                setRemindersEnabled(value);
                void setQuestRemindersEnabled(value);
              }}
              value={remindersEnabled}
              trackColor={{
                false: graphiteTheme.borderStrong,
                true: graphiteTheme.accent,
              }}
            />
          </View>
        </LinearCard>

        <LinearCard className="rounded-lg border p-3">
          <Text
            style={{ color: graphiteTheme.text, fontFamily: 'Inter_500Medium' }}
          >
            Export all my data as JSON
          </Text>
          <View className="mt-3">
            <Button
              accessibilityLabel="Export all data"
              disabled={exportMutation.isPending}
              fullWidth
              onPress={() => exportMutation.mutate()}
            >
              {exportMutation.isPending ? 'Exporting...' : 'Export JSON'}
            </Button>
          </View>
        </LinearCard>

        <LinearCard className="rounded-lg border p-3">
          <Text
            style={{ color: graphiteTheme.text, fontFamily: 'Inter_500Medium' }}
          >
            Delete my account
          </Text>
          <Text className="mt-1" style={{ color: graphiteTheme.textMuted }}>
            This deletes all your rows and resets the app.
          </Text>
          <View className="mt-3">
            <Button
              accessibilityLabel="Delete account"
              variant="danger"
              size="lg"
              fullWidth
              disabled={deleteMutation.isPending}
              onPress={() => {
                Alert.alert('Delete account?', 'This cannot be undone.', [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: () => deleteMutation.mutate(),
                  },
                ]);
              }}
            >
              {deleteMutation.isPending ? 'Deleting...' : 'Delete account'}
            </Button>
          </View>
        </LinearCard>

        <LinearCard className="rounded-lg border p-3">
          <Text style={{ color: graphiteTheme.textFaded }}>App version</Text>
          <Text
            style={{ color: graphiteTheme.text, fontFamily: 'Inter_500Medium' }}
          >
            {version}
          </Text>
        </LinearCard>
      </ScrollView>
    </View>
  );
}
