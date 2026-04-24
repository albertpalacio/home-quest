import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/Text';
import {
  buildAchievementProgress,
  getUserAchievements,
} from '@/lib/api/achievements';
import { graphiteTheme } from '@/lib/constants/theme';
import { useSession } from '@/lib/context/session-context';

export default function AchievementsScreen() {
  const insets = useSafeAreaInsets();
  const { userId } = useSession();

  const query = useQuery({
    queryKey: ['user-achievements', userId],
    queryFn: () => getUserAchievements(userId),
    enabled: !!userId,
  });

  const items = buildAchievementProgress({
    userAchievements: query.data ?? [],
  });

  const earned = items.filter((item) => item.earned);
  const locked = items.filter((item) => !item.earned);

  return (
    <View
      className="flex-1"
      style={{ backgroundColor: graphiteTheme.bg, paddingTop: insets.top }}
    >
      <View
        className="flex-row items-center gap-3 px-5 pb-3 pt-4"
        style={{
          borderBottomColor: graphiteTheme.border,
          borderBottomWidth: 1,
        }}
      >
        <Pressable
          accessibilityLabel="Go back"
          hitSlop={12}
          onPress={() => router.back()}
        >
          <ChevronLeft color={graphiteTheme.text} size={22} />
        </Pressable>
        <Text
          style={{
            color: graphiteTheme.text,
            fontSize: 20,
            fontFamily: 'Inter_600SemiBold',
          }}
        >
          Achievements
        </Text>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 20, gap: 10 }}
      >
        {earned.length > 0 && (
          <>
            <Text
              style={{
                color: graphiteTheme.textMuted,
                fontSize: 11,
                fontFamily: 'Inter_600SemiBold',
                letterSpacing: 0.8,
                textTransform: 'uppercase',
                marginBottom: 4,
              }}
            >
              Earned · {earned.length}
            </Text>
            {earned.map((item) => (
              <View
                key={item.id}
                className="flex-row items-center gap-4 rounded-2xl p-4"
                style={{ backgroundColor: graphiteTheme.surface }}
              >
                <Text style={{ fontSize: 28 }}>{item.icon}</Text>
                <View className="flex-1">
                  <Text
                    style={{
                      color: graphiteTheme.text,
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 15,
                    }}
                  >
                    {item.name}
                  </Text>
                  <Text
                    style={{
                      color: graphiteTheme.textMuted,
                      fontFamily: 'Inter_400Regular',
                      fontSize: 13,
                    }}
                  >
                    {item.description}
                  </Text>
                  {item.earnedAt && (
                    <Text
                      style={{
                        color: graphiteTheme.textFaded,
                        fontFamily: 'Inter_400Regular',
                        fontSize: 11,
                        marginTop: 2,
                      }}
                    >
                      {new Date(item.earnedAt).toLocaleDateString()}
                    </Text>
                  )}
                </View>
              </View>
            ))}
          </>
        )}

        {locked.length > 0 && (
          <>
            <Text
              style={{
                color: graphiteTheme.textMuted,
                fontSize: 11,
                fontFamily: 'Inter_600SemiBold',
                letterSpacing: 0.8,
                textTransform: 'uppercase',
                marginBottom: 4,
                marginTop: earned.length > 0 ? 8 : 0,
              }}
            >
              Locked · {locked.length}
            </Text>
            {locked.map((item) => (
              <View
                key={item.id}
                className="flex-row items-center gap-4 rounded-2xl p-4"
                style={{
                  backgroundColor: graphiteTheme.surface,
                  opacity: 0.45,
                }}
              >
                <Text style={{ fontSize: 28 }}>{item.icon}</Text>
                <View className="flex-1">
                  <Text
                    style={{
                      color: graphiteTheme.text,
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 15,
                    }}
                  >
                    {item.name}
                  </Text>
                  <Text
                    style={{
                      color: graphiteTheme.textMuted,
                      fontFamily: 'Inter_400Regular',
                      fontSize: 13,
                    }}
                  >
                    {item.description}
                  </Text>
                </View>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}
