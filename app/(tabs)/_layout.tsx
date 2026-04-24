import { Redirect, Tabs } from 'expo-router';
import { BookOpen, Building2, Home, Wrench } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CenterTabButton } from '@/components/ui/CenterTabButton';
import { useSession } from '@/lib/context/session-context';
import { useProperty } from '@/lib/hooks/useProperty';
import { useQuestReminders } from '@/lib/hooks/useQuestReminders';
import { useQuests } from '@/lib/hooks/useQuests';

type Route = { key: string; name: string };

type TabBarProps = {
  state: { routes: Route[]; index: number };
  navigation: {
    emit: (args: {
      type: string;
      target: string;
      canPreventDefault: boolean;
    }) => { defaultPrevented: boolean };
    navigate: (name: string) => void;
  };
};

const TAB_CONFIG: Record<
  string,
  {
    label: string;
    Icon: React.ComponentType<{
      size: number;
      color: string;
      strokeWidth: number;
    }>;
  }
> = {
  quests: { label: 'Quests', Icon: Home },
  upkeep: { label: 'Upkeep', Icon: Wrench },
  journal: { label: 'Journal', Icon: BookOpen },
  house: { label: 'House', Icon: Building2 },
};

function CustomTabBar({ state, navigation }: TabBarProps) {
  return (
    <SafeAreaView
      edges={['bottom']}
      style={{
        backgroundColor: '#FFFFFF',
        borderTopWidth: 1,
        borderTopColor: '#E8E8EA',
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          height: 64,
          alignItems: 'center',
          paddingHorizontal: 8,
        }}
      >
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          // Center elevated Hub button
          if (route.name === 'index') {
            return (
              <View key={route.key} style={{ flex: 1, alignItems: 'center' }}>
                <CenterTabButton focused={isFocused} onPress={onPress} />
              </View>
            );
          }

          // Regular tab button
          const item = TAB_CONFIG[route.name];
          if (!item) {
            return null;
          }
          const { Icon, label } = item;
          const color = isFocused ? '#2F5FE0' : '#9499A5';

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                paddingVertical: 8,
                position: 'relative',
              }}
            >
              <Icon
                color={color}
                size={22}
                strokeWidth={isFocused ? 2.25 : 1.75}
              />
              <Text
                style={{
                  fontSize: 11,
                  color,
                  fontFamily: isFocused
                    ? 'Inter_600SemiBold'
                    : 'Inter_500Medium',
                }}
              >
                {label}
              </Text>
              {isFocused ? (
                <View
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    width: 20,
                    height: 3,
                    borderRadius: 99,
                    backgroundColor: '#2F5FE0',
                  }}
                />
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

export default function TabsLayout() {
  const { isReady, onboardingComplete } = useSession();
  const propertyQuery = useProperty();
  const propertyId = propertyQuery.data?.[0]?.id ?? null;
  const questsQuery = useQuests(propertyId);

  useQuestReminders(questsQuery.data);

  if (!isReady) {
    return null;
  }

  if (!onboardingComplete) {
    return <Redirect href="/onboarding/welcome" />;
  }

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => (
        <CustomTabBar
          navigation={props.navigation as TabBarProps['navigation']}
          state={props.state as TabBarProps['state']}
        />
      )}
    >
      {/* Order determines left-to-right visual position */}
      <Tabs.Screen name="quests" />
      <Tabs.Screen name="upkeep" />
      <Tabs.Screen name="index" />
      <Tabs.Screen name="journal" />
      <Tabs.Screen name="house" />
    </Tabs>
  );
}
