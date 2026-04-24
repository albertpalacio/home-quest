import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  differenceInCalendarDays,
  isSameMonth,
  isSameYear,
  parseISO,
  startOfDay,
  startOfWeek,
  subDays,
} from 'date-fns';
import { useRouter } from 'expo-router';
import {
  Bell,
  CheckCircle2,
  Circle,
  Compass,
  Flame,
  Plus,
  Search,
  Settings,
  Sparkles,
  X,
  Zap,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddQuestSheet } from '@/components/quests/AddQuestSheet';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Pill } from '@/components/ui/Pill';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { getSupabaseClient } from '@/lib/api/supabase';
import { graphiteTheme } from '@/lib/constants/theme';
import { useLevel } from '@/lib/hooks/useLevel';
import { useProperty } from '@/lib/hooks/useProperty';
import type { QuestTemplatesRow, UserQuestsRow } from '@/lib/schemas';
import { getQuestXpFromMetadata } from '@/lib/utils/custom-quest';

function SectionLabel({
  children,
  color = graphiteTheme.textFaded,
}: {
  children: string;
  color?: string;
}) {
  return (
    <Text
      className="text-xs"
      style={{
        color,
        letterSpacing: 0.8,
        fontFamily: 'Inter_500Medium',
      }}
    >
      {children}
    </Text>
  );
}

function LoadingSkeleton() {
  return (
    <View className="gap-3">
      {[1, 2, 3].map((key) => (
        <View
          className="h-20 rounded-2xl"
          key={key}
          style={{ backgroundColor: graphiteTheme.border }}
        />
      ))}
    </View>
  );
}

type HubQuest = UserQuestsRow & {
  quest_templates: QuestTemplatesRow | null;
};

function formatTier(tier: QuestTemplatesRow['tier'] | undefined) {
  if (!tier) {
    return 'quest';
  }

  return tier.replace('_', ' ');
}

const CHECKLIST_DISMISSED_KEY = 'onboarding_checklist_dismissed_v1';

function XpCard({
  xp,
  level,
}: {
  xp: number;
  level: ReturnType<typeof import('@/lib/utils/xp').getLevelFromXp>;
}) {
  const xpInLevel = xp - level.requiredXp;
  const xpNeeded = level.nextLevel
    ? level.nextLevel.requiredXp - level.requiredXp
    : 0;

  return (
    <View
      className="rounded-2xl border p-4"
      style={{
        backgroundColor: graphiteTheme.surface,
        borderColor: graphiteTheme.border,
      }}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <View
            className="h-8 w-8 items-center justify-center rounded-full"
            style={{ backgroundColor: graphiteTheme.accentBg }}
          >
            <Zap color={graphiteTheme.accent} size={14} />
          </View>
          <View>
            <Text
              className="text-xs"
              style={{
                color: graphiteTheme.textFaded,
                fontFamily: 'Inter_500Medium',
                letterSpacing: 0.8,
              }}
            >
              LEVEL {level.level}
            </Text>
            <Text
              style={{
                color: graphiteTheme.text,
                fontFamily: 'Inter_600SemiBold',
                fontSize: 16,
              }}
            >
              {level.title}
            </Text>
          </View>
        </View>
        <View className="items-end">
          <Text
            style={{
              color: graphiteTheme.accent,
              fontFamily: 'Inter_700Bold',
              fontSize: 18,
            }}
          >
            {xp.toLocaleString()}
          </Text>
          <Text
            className="text-xs"
            style={{
              color: graphiteTheme.textFaded,
              fontFamily: 'Inter_400Regular',
            }}
          >
            total XP
          </Text>
        </View>
      </View>

      <View className="mt-3">
        <ProgressBar animated progress={level.progressToNext} />
        {level.nextLevel ? (
          <View className="mt-1 flex-row justify-between">
            <Text
              className="text-xs"
              style={{
                color: graphiteTheme.textFaded,
                fontFamily: 'Inter_400Regular',
              }}
            >
              {xpInLevel} / {xpNeeded} XP
            </Text>
            <Text
              className="text-xs"
              style={{
                color: graphiteTheme.textFaded,
                fontFamily: 'Inter_400Regular',
              }}
            >
              Next: {level.nextLevel.title}
            </Text>
          </View>
        ) : (
          <Text
            className="mt-1 text-center text-xs"
            style={{
              color: graphiteTheme.accent,
              fontFamily: 'Inter_500Medium',
            }}
          >
            Max level reached!
          </Text>
        )}
      </View>
    </View>
  );
}

const CHECKLIST_STEPS = [
  {
    id: 'add_quest',
    label: 'Add your first quest',
    hint: 'Tap the + button to get started',
  },
  {
    id: 'complete_quest',
    label: 'Complete a task',
    hint: 'Mark any quest as done',
  },
  {
    id: 'level_up',
    label: 'Level up',
    hint: 'Earn 300 XP to reach Apprentice II',
  },
];

function OnboardingChecklist({
  hasQuest,
  hasCompleted,
  hasLeveledUp,
  onDismiss,
}: {
  hasQuest: boolean;
  hasCompleted: boolean;
  hasLeveledUp: boolean;
  onDismiss: () => void;
}) {
  const done = [hasQuest, hasCompleted, hasLeveledUp];
  const completedCount = done.filter(Boolean).length;

  const anim = useMemo(() => new Animated.Value(1), []);

  const handleDismiss = () => {
    Animated.timing(anim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(onDismiss);
  };

  return (
    <Animated.View style={{ opacity: anim }}>
      <View
        className="rounded-2xl border p-4"
        style={{
          backgroundColor: graphiteTheme.surface,
          borderColor: graphiteTheme.border,
        }}
      >
        <View className="flex-row items-center justify-between">
          <Text
            style={{
              color: graphiteTheme.text,
              fontFamily: 'Inter_600SemiBold',
              fontSize: 15,
            }}
          >
            Getting Started
          </Text>
          <Pressable hitSlop={12} onPress={handleDismiss}>
            <X color={graphiteTheme.textFaded} size={16} />
          </Pressable>
        </View>

        <Text
          className="mt-1 text-xs"
          style={{
            color: graphiteTheme.textMuted,
            fontFamily: 'Inter_400Regular',
          }}
        >
          {completedCount} of {CHECKLIST_STEPS.length} complete
        </Text>

        <View className="mt-3 gap-3">
          {CHECKLIST_STEPS.map((step, i) => {
            const isComplete = done[i] ?? false;
            return (
              <View className="flex-row items-start gap-3" key={step.id}>
                {isComplete ? (
                  <CheckCircle2
                    color={graphiteTheme.green ?? '#1E8754'}
                    size={18}
                  />
                ) : (
                  <Circle color={graphiteTheme.borderStrong} size={18} />
                )}
                <View className="flex-1">
                  <Text
                    style={{
                      color: isComplete
                        ? graphiteTheme.textMuted
                        : graphiteTheme.text,
                      fontFamily: 'Inter_500Medium',
                      textDecorationLine: isComplete ? 'line-through' : 'none',
                    }}
                  >
                    {step.label}
                  </Text>
                  {!isComplete && (
                    <Text
                      className="mt-0.5 text-xs"
                      style={{
                        color: graphiteTheme.textFaded,
                        fontFamily: 'Inter_400Regular',
                      }}
                    >
                      {step.hint}
                    </Text>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </Animated.View>
  );
}

export default function HubIndexScreen() {
  const router = useRouter();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [checklistDismissed, setChecklistDismissed] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(CHECKLIST_DISMISSED_KEY)
      .then((val) => {
        if (val === 'true') setChecklistDismissed(true);
      })
      .catch(() => {});
  }, []);

  const dismissChecklist = () => {
    setChecklistDismissed(true);
    AsyncStorage.setItem(CHECKLIST_DISMISSED_KEY, 'true').catch(() => {});
  };

  const queryClient = useQueryClient();
  const propertiesQuery = useProperty();
  const propertyId = propertiesQuery.data?.[0]?.id;

  const questsQuery = useQuery({
    queryKey: ['user_quests', propertyId],
    queryFn: async (): Promise<HubQuest[]> => {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('user_quests')
        .select('*, quest_templates(*)')
        .eq('property_id', propertyId)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      return (data as HubQuest[] | null) ?? [];
    },
    enabled: Boolean(propertyId),
  });

  const today = startOfDay(new Date());
  const quests = questsQuery.data ?? [];

  const overdueQuests = useMemo(() => {
    return quests.filter(
      (quest) =>
        Boolean(quest.due_date) &&
        new Date(quest.due_date as string) < new Date() &&
        quest.status !== 'completed',
    );
  }, [quests]);

  const upcomingQuests = useMemo(() => {
    return quests.filter((quest) => quest.status === 'todo').slice(0, 5);
  }, [quests]);

  const greetingHeadline = useMemo(() => {
    if (overdueQuests.length > 0) {
      return 'A few things need attention.';
    }

    if (upcomingQuests.length > 0) {
      return 'A quiet morning.';
    }

    return "You're caught up.";
  }, [overdueQuests.length, upcomingQuests.length]);

  const completedThisMonthCount = useMemo(() => {
    const now = new Date();

    return quests.filter((quest) => {
      if (quest.status !== 'completed' || !quest.completed_at) {
        return false;
      }

      const completedAt = parseISO(quest.completed_at);

      return isSameMonth(completedAt, now) && isSameYear(completedAt, now);
    }).length;
  }, [quests]);

  const savedYearToDate = useMemo(() => {
    const now = new Date();

    return quests.reduce((sum, quest) => {
      if (quest.status !== 'completed' || !quest.completed_at) {
        return sum;
      }

      const completedAt = parseISO(quest.completed_at);
      if (!isSameYear(completedAt, now)) {
        return sum;
      }

      return sum + (quest.quest_templates?.money_saved_estimate ?? 0);
    }, 0);
  }, [quests]);

  const completedXp = useMemo(() => {
    return quests.reduce((sum, quest) => {
      if (quest.status !== 'completed') {
        return sum;
      }

      return sum + getQuestXpFromMetadata(quest, quest.quest_templates);
    }, 0);
  }, [quests]);

  const level = useLevel(completedXp);

  const weekStreak = useMemo(() => {
    const completedDates = quests
      .filter((q) => q.status === 'completed' && q.completed_at)
      .map((q) => parseISO(q.completed_at as string));

    if (completedDates.length === 0) return 0;

    let count = 0;
    let weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });

    for (let i = 0; i < 52; i++) {
      const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
      const hasActivity = completedDates.some(
        (d) => d >= weekStart && d < weekEnd,
      );
      if (!hasActivity) break;
      count++;
      weekStart = subDays(weekStart, 7);
    }

    return count;
  }, [quests]);

  const onRefresh = async () => {
    setIsRefreshing(true);

    await Promise.all([questsQuery.refetch(), propertiesQuery.refetch()]);

    setIsRefreshing(false);
  };

  const isLoading = questsQuery.isPending || propertiesQuery.isPending;

  return (
    <SafeAreaView
      edges={['top']}
      style={{ flex: 1, backgroundColor: graphiteTheme.bg }}
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          backgroundColor: graphiteTheme.bg,
          paddingBottom: 24,
        }}
        refreshControl={
          <RefreshControl
            onRefresh={onRefresh}
            refreshing={isRefreshing}
            tintColor={graphiteTheme.accent}
          />
        }
      >
        <View
          className="flex-row items-center justify-between px-5 pb-4 pt-3"
          style={{
            borderBottomWidth: 1,
            borderBottomColor: graphiteTheme.border,
          }}
        >
          <View className="flex-row items-center gap-2">
            <View
              className="h-6 w-6 items-center justify-center rounded-md"
              style={{ backgroundColor: graphiteTheme.accent }}
            >
              <Compass color={graphiteTheme.surface} size={14} />
            </View>
            <Text
              className="text-base"
              style={{
                color: graphiteTheme.text,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              Home Quest
            </Text>
          </View>

          <View className="flex-row items-center gap-4">
            <Search color={graphiteTheme.textMuted} size={18} />
            <Bell color={graphiteTheme.textMuted} size={18} />
            <Pressable
              accessibilityLabel="Settings"
              hitSlop={12}
              onPress={() => router.push('/settings')}
            >
              <Settings color={graphiteTheme.textMuted} size={18} />
            </Pressable>
          </View>
        </View>

        <View className="px-5 pt-5">
          <SectionLabel>QUEST HUB</SectionLabel>
          <Text
            className="mt-1"
            style={{
              color: graphiteTheme.text,
              fontSize: 28,
              lineHeight: 34,
              fontFamily: 'Inter_600SemiBold',
            }}
          >
            {greetingHeadline}
          </Text>
        </View>

        <View className="mt-5 px-5">
          {isLoading ? (
            <LoadingSkeleton />
          ) : quests.length === 0 ? (
            <View className="gap-5">
              {!checklistDismissed ? (
                <OnboardingChecklist
                  hasCompleted={false}
                  hasLeveledUp={level.level >= 2}
                  hasQuest={false}
                  onDismiss={dismissChecklist}
                />
              ) : null}

              <XpCard level={level} xp={completedXp} />

              <View
                style={{
                  flex: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 24,
                }}
              >
                <Text
                  style={{
                    fontSize: 20,
                    fontWeight: '600',
                    color: '#0F1116',
                    marginBottom: 8,
                    textAlign: 'center',
                  }}
                >
                  You're all caught up
                </Text>
                <Text
                  style={{
                    fontSize: 14,
                    color: '#5C6170',
                    textAlign: 'center',
                    marginBottom: 24,
                    lineHeight: 20,
                  }}
                >
                  Nothing overdue. Nothing on the horizon. Add a quest or let us
                  suggest a starter set.
                </Text>
                <Button
                  onPress={() => router.push('/quests')}
                  size="md"
                  variant="primary"
                >
                  Browse quests
                </Button>
              </View>
            </View>
          ) : (
            <View className="gap-5">
              {overdueQuests.length > 0 ? (
                <View>
                  <SectionLabel color={graphiteTheme.red}>
                    {`OVERDUE · ${overdueQuests.length}`}
                  </SectionLabel>
                  <View className="mt-3 gap-3">
                    {overdueQuests.map((quest) => {
                      const dueDate = quest.due_date
                        ? parseISO(quest.due_date)
                        : today;
                      const daysLate = differenceInCalendarDays(today, dueDate);

                      return (
                        <View
                          className="rounded-2xl border p-4"
                          key={quest.id}
                          style={{
                            backgroundColor: graphiteTheme.surface,
                            borderColor: graphiteTheme.border,
                            borderLeftWidth: 3,
                            borderLeftColor: graphiteTheme.red,
                          }}
                        >
                          <Text
                            className="text-base"
                            style={{
                              color: graphiteTheme.text,
                              fontFamily: 'Inter_600SemiBold',
                            }}
                          >
                            {quest.custom_title ??
                              quest.quest_templates?.title ??
                              'Scheduled quest'}
                          </Text>
                          <Text
                            className="mt-1 text-sm"
                            style={{
                              color: graphiteTheme.textMuted,
                              fontFamily: 'Inter_400Regular',
                            }}
                          >
                            {(quest.quest_templates
                              ? `${quest.quest_templates.category} · ${formatTier(quest.quest_templates.tier)}`
                              : 'custom quest'
                            ).toUpperCase()}
                          </Text>
                          <Text
                            className="mt-1 text-sm"
                            style={{
                              color: graphiteTheme.red,
                              fontFamily: 'Inter_400Regular',
                            }}
                          >
                            {`${daysLate} day${daysLate === 1 ? '' : 's'} late`}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              <View>
                <SectionLabel>NEXT 30 DAYS</SectionLabel>
                <View className="mt-3 gap-3">
                  {upcomingQuests.length > 0 ? (
                    upcomingQuests.map((quest) => {
                      const dueDate = quest.due_date
                        ? parseISO(quest.due_date)
                        : today;
                      const daysUntil = Math.max(
                        0,
                        differenceInCalendarDays(dueDate, today),
                      );

                      return (
                        <View
                          className="rounded-2xl border p-4"
                          key={quest.id}
                          style={{
                            backgroundColor: graphiteTheme.surface,
                            borderColor: graphiteTheme.border,
                          }}
                        >
                          <View className="flex-row items-start gap-3">
                            <View
                              className="mt-0.5 h-8 w-8 items-center justify-center rounded-full"
                              style={{
                                backgroundColor: graphiteTheme.accentBg,
                              }}
                            >
                              <Sparkles
                                color={graphiteTheme.accent}
                                size={14}
                              />
                            </View>
                            <View className="flex-1">
                              <Text
                                className="text-base"
                                style={{
                                  color: graphiteTheme.text,
                                  fontFamily: 'Inter_600SemiBold',
                                }}
                              >
                                {quest.custom_title ??
                                  quest.quest_templates?.title ??
                                  'Scheduled quest'}
                              </Text>
                              <View className="mt-2">
                                <Pill
                                  label={`${quest.quest_templates?.category ?? 'custom'} · ${formatTier(quest.quest_templates?.tier)} · In ${daysUntil} day${daysUntil === 1 ? '' : 's'}`}
                                />
                              </View>
                            </View>
                          </View>
                        </View>
                      );
                    })
                  ) : (
                    <Text
                      style={{
                        color: graphiteTheme.textMuted,
                        fontFamily: 'Inter_400Regular',
                      }}
                    >
                      Nothing upcoming in the next 30 days.
                    </Text>
                  )}
                </View>
              </View>

              {!checklistDismissed &&
              (quests.length === 0 ||
                !quests.some((q) => q.status === 'completed') ||
                level.level < 2) ? (
                <OnboardingChecklist
                  hasCompleted={quests.some((q) => q.status === 'completed')}
                  hasLeveledUp={level.level >= 2}
                  hasQuest={quests.length > 0}
                  onDismiss={dismissChecklist}
                />
              ) : null}

              <XpCard level={level} xp={completedXp} />

              {weekStreak > 0 ? (
                <View
                  className="flex-row items-center gap-3 rounded-2xl border p-4"
                  style={{
                    backgroundColor: graphiteTheme.surface,
                    borderColor: graphiteTheme.border,
                  }}
                >
                  <View
                    className="h-9 w-9 items-center justify-center rounded-full"
                    style={{ backgroundColor: '#FEF3C7' }}
                  >
                    <Flame color="#D97706" size={18} />
                  </View>
                  <View className="flex-1">
                    <Text
                      style={{
                        color: graphiteTheme.text,
                        fontFamily: 'Inter_600SemiBold',
                        fontSize: 15,
                      }}
                    >
                      {`${weekStreak}-week streak`}
                    </Text>
                    <Text
                      className="mt-0.5 text-xs"
                      style={{
                        color: graphiteTheme.textMuted,
                        fontFamily: 'Inter_400Regular',
                      }}
                    >
                      Keep completing tasks every week!
                    </Text>
                  </View>
                </View>
              ) : null}

              <Pressable
                className="flex-row items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-4"
                onPress={() => setQuickAddOpen(true)}
                style={{ borderColor: graphiteTheme.borderStrong }}
              >
                <Plus color={graphiteTheme.textMuted} size={16} />
                <Text
                  style={{
                    color: graphiteTheme.textMuted,
                    fontFamily: 'Inter_500Medium',
                  }}
                >
                  Add a quick note or quest
                </Text>
              </Pressable>

              <View className="flex-row flex-wrap gap-3">
                <View className="w-[31%]">
                  <Card>
                    <SectionLabel>DONE</SectionLabel>
                    <Text
                      className="mt-2"
                      style={{
                        color: graphiteTheme.text,
                        fontSize: 20,
                        fontFamily: 'Inter_600SemiBold',
                      }}
                    >
                      {completedThisMonthCount}
                    </Text>
                  </Card>
                </View>

                <View className="w-[31%]">
                  <Card>
                    <SectionLabel>SAVED YTD</SectionLabel>
                    <Text
                      className="mt-2"
                      style={{
                        color: graphiteTheme.text,
                        fontSize: 20,
                        fontFamily: 'Inter_600SemiBold',
                      }}
                    >
                      {`$${savedYearToDate}`}
                    </Text>
                  </Card>
                </View>

                <View className="w-[31%]">
                  <Card>
                    <SectionLabel>QUESTS</SectionLabel>
                    <Text
                      className="mt-2"
                      style={{
                        color: graphiteTheme.text,
                        fontSize: 20,
                        fontFamily: 'Inter_600SemiBold',
                      }}
                    >
                      {quests.length}
                    </Text>
                  </Card>
                </View>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      <AddQuestSheet
        onClose={() => setQuickAddOpen(false)}
        onCreated={async (questId: string) => {
          await queryClient.invalidateQueries({ queryKey: ['user_quests'] });
          setQuickAddOpen(false);
          router.push({
            pathname: '/(tabs)/quests',
            params: { newQuestId: questId },
          });
        }}
        propertyId={propertiesQuery.data?.[0]?.id ?? null}
        quickCapture
        visible={quickAddOpen}
      />
    </SafeAreaView>
  );
}
