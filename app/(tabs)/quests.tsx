import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CheckCircle2, Circle } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddQuestSheet } from '@/components/quests/AddQuestSheet';
import { QuestDetailSheet } from '@/components/quests/QuestDetailSheet';
import { awardAchievements } from '@/lib/api/achievements';
import { markQuestDoneAndCreateRecurringNext } from '@/lib/api/quests';
import { graphiteTheme } from '@/lib/constants/theme';
import { useSession } from '@/lib/context/session-context';
import { useProperty } from '@/lib/hooks/useProperty';
import { useQuests } from '@/lib/hooks/useQuests';
import { useQuestTemplates } from '@/lib/hooks/useQuestTemplates';
import type { QuestTemplatesRow, UserQuestsRow } from '@/lib/schemas';
import {
  getQuestXpFromMetadata,
  parseCustomQuestMetadata,
} from '@/lib/utils/custom-quest';
import { getLevelFromXp } from '@/lib/utils/xp';

type QuestFilter = 'all' | QuestTemplatesRow['tier'];

const filters: Array<{ label: string; value: QuestFilter }> = [
  { label: 'All', value: 'all' },
  { label: 'Quick', value: 'quick_job' },
  { label: 'Weekend', value: 'weekend_job' },
  { label: 'Big', value: 'big_job' },
  { label: 'Investigate', value: 'investigate' },
  { label: 'Hire Pro', value: 'hire_pro' },
];

function formatTier(tier: QuestTemplatesRow['tier']) {
  return tier
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatCategory(category: QuestTemplatesRow['category']) {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

function QuestSkeleton() {
  return (
    <View className="gap-3 px-5 pt-4">
      {[1, 2, 3, 4].map((item) => (
        <View
          className="h-24 rounded-2xl"
          key={item}
          style={{ backgroundColor: graphiteTheme.border }}
        />
      ))}
    </View>
  );
}

export default function QuestsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    newQuestId?: string;
    openAdd?: string;
  }>();
  const queryClient = useQueryClient();
  const { userId } = useSession();
  const propertiesQuery = useProperty();
  const propertyId = propertiesQuery.data?.[0]?.id ?? null;
  const questsQuery = useQuests(propertyId);
  const templatesQuery = useQuestTemplates();
  const listRef = useRef<ScrollView>(null);

  const [activeFilter, setActiveFilter] = useState<QuestFilter>('all');
  const [selectedQuestId, setSelectedQuestId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [addQuestOpen, setAddQuestOpen] = useState(false);
  const [highlightQuestId, setHighlightQuestId] = useState<string | null>(null);

  const templatesById = useMemo(() => {
    return new Map((templatesQuery.data ?? []).map((item) => [item.id, item]));
  }, [templatesQuery.data]);

  const totalXp = useMemo(() => {
    return (questsQuery.data ?? []).reduce((sum, quest) => {
      if (quest.status !== 'completed') return sum;
      const tpl = quest.template_id
        ? templatesById.get(quest.template_id)
        : undefined;
      return sum + getQuestXpFromMetadata(quest, tpl ?? null);
    }, 0);
  }, [questsQuery.data, templatesById]);

  const quests = useMemo(() => {
    return [...(questsQuery.data ?? [])].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  }, [questsQuery.data]);

  useEffect(() => {
    if (!params.newQuestId || quests.length === 0) {
      return;
    }

    const exists = quests.some((item) => item.id === params.newQuestId);
    if (!exists) {
      return;
    }

    listRef.current?.scrollTo({ y: 0, animated: true });
    setHighlightQuestId(params.newQuestId);
    setTimeout(() => setHighlightQuestId(null), 2200);
    router.replace('/(tabs)/quests');
  }, [params.newQuestId, quests, router]);

  useEffect(() => {
    if (params.openAdd !== '1') {
      return;
    }

    setAddQuestOpen(true);
    router.replace('/(tabs)/quests');
  }, [params.openAdd, router]);

  const selectedQuest = useMemo(() => {
    if (!selectedQuestId) {
      return null;
    }

    return quests.find((quest) => quest.id === selectedQuestId) ?? null;
  }, [quests, selectedQuestId]);

  const selectedTemplate = selectedQuest?.template_id
    ? (templatesById.get(selectedQuest.template_id) ?? null)
    : null;

  const filteredQuests = useMemo(() => {
    if (activeFilter === 'all') {
      return quests;
    }

    return quests.filter((quest) => {
      if (!quest.template_id) {
        return false;
      }

      return templatesById.get(quest.template_id)?.tier === activeFilter;
    });
  }, [activeFilter, quests, templatesById]);

  const completeQuestMutation = useMutation({
    mutationFn: async (quest: UserQuestsRow) => {
      return markQuestDoneAndCreateRecurringNext({
        quest,
        template: quest.template_id
          ? (templatesById.get(quest.template_id) ?? null)
          : null,
      });
    },
    onMutate: async (quest) => {
      const questsQueryKey = ['quests', propertyId];
      await queryClient.cancelQueries({ queryKey: questsQueryKey });
      const previous =
        queryClient.getQueryData<UserQuestsRow[]>(questsQueryKey) ?? [];

      queryClient.setQueryData<UserQuestsRow[]>(
        questsQueryKey,
        (current = []) =>
          current.map((item) =>
            item.id === quest.id
              ? {
                  ...item,
                  status: 'completed',
                  completed_at: new Date().toISOString(),
                }
              : item,
          ),
      );

      return { previous, xpBeforeCompletion: totalXp };
    },
    onError: (_error, _quest, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['quests', propertyId], context.previous);
      }
    },
    onSuccess: (_result, quest, context) => {
      const template = quest.template_id
        ? templatesById.get(quest.template_id)
        : null;
      const xp = getQuestXpFromMetadata(quest, template ?? null);
      const oldLevel = getLevelFromXp(context?.xpBeforeCompletion ?? 0);
      const newLevel = getLevelFromXp((context?.xpBeforeCompletion ?? 0) + xp);
      setToastMessage(`Marked done · +${xp} XP`);
      if (newLevel.title !== oldLevel.title) {
        setTimeout(() => {
          setToastMessage(`🎉 Level Up! You're now a ${newLevel.title}`);
          setTimeout(() => setToastMessage(null), 2400);
        }, 1800);
      } else {
        setTimeout(() => setToastMessage(null), 1600);
      }
      // Check achievements asynchronously
      const allQuests =
        queryClient.getQueryData<UserQuestsRow[]>(['quests', propertyId]) ?? [];
      const property = propertiesQuery.data?.[0];
      if (userId && property) {
        awardAchievements({
          userId,
          context: {
            quests: allQuests,
            templatesById,
            photoCount: 0,
            propertyCreatedAt: property.created_at ?? null,
          },
        })
          .then((earned) => {
            if (earned.length > 0) {
              const delay = newLevel.title !== oldLevel.title ? 4400 : 1800;
              setTimeout(() => {
                setToastMessage(`🏆 Achievement: ${earned[0].name}`);
                setTimeout(() => setToastMessage(null), 2400);
              }, delay);
            }
          })
          .catch(() => {});
      }
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ['quests'] });
      setSelectedQuestId(null);
    },
  });

  const onRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([questsQuery.refetch(), templatesQuery.refetch()]);
    setIsRefreshing(false);
  };

  const isLoading = questsQuery.isLoading || templatesQuery.isLoading;

  return (
    <View
      className="flex-1"
      style={{ backgroundColor: graphiteTheme.bg, paddingTop: insets.top }}
    >
      <View className="px-5 pb-2 pt-3">
        <View className="flex-row items-center justify-between">
          <Text
            style={{
              color: graphiteTheme.text,
              fontSize: 22,
              fontFamily: 'Inter_600SemiBold',
            }}
          >
            All quests
          </Text>
          <Text
            style={{
              color: graphiteTheme.textFaded,
              fontFamily: 'Inter_400Regular',
            }}
          >
            {`${quests.length} total`}
          </Text>
        </View>

        <ScrollView
          className="mt-4"
          contentContainerStyle={{ gap: 8, paddingRight: 20 }}
          horizontal
          showsHorizontalScrollIndicator={false}
        >
          {filters.map((filter) => {
            const active = activeFilter === filter.value;

            return (
              <Pressable
                className="rounded-full border px-4 py-2"
                key={filter.value}
                onPress={() => setActiveFilter(filter.value)}
                style={{
                  backgroundColor: active
                    ? graphiteTheme.text
                    : graphiteTheme.surface,
                  borderColor: active
                    ? graphiteTheme.text
                    : graphiteTheme.border,
                }}
              >
                <Text
                  style={{
                    color: active
                      ? graphiteTheme.surface
                      : graphiteTheme.textMuted,
                    fontFamily: active
                      ? 'Inter_600SemiBold'
                      : 'Inter_500Medium',
                  }}
                >
                  {filter.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <QuestSkeleton />
      ) : (
        <ScrollView
          ref={listRef}
          className="flex-1"
          contentContainerStyle={{
            gap: 10,
            paddingHorizontal: 20,
            paddingVertical: 14,
          }}
          refreshControl={
            <RefreshControl
              onRefresh={onRefresh}
              refreshing={isRefreshing}
              tintColor={graphiteTheme.accent}
            />
          }
        >
          {filteredQuests.length > 0 ? (
            filteredQuests.map((quest) => {
              const template = quest.template_id
                ? (templatesById.get(quest.template_id) ?? null)
                : null;
              const customMeta = parseCustomQuestMetadata(quest.notes);
              const isDone = quest.status === 'completed';
              const title =
                quest.custom_title ?? template?.title ?? 'Untitled quest';
              const categoryLabel = template
                ? formatCategory(template.category)
                : customMeta?.custom?.category
                  ? formatCategory(customMeta.custom.category)
                  : 'Custom';
              const tierLabel = template
                ? formatTier(template.tier)
                : customMeta?.custom?.tier
                  ? formatTier(customMeta.custom.tier)
                  : 'Quest';
              const timeLabel =
                template?.time_estimate ??
                customMeta?.custom?.estimatedTime ??
                '—';
              const savedAmount = template?.money_saved_estimate ?? 0;

              return (
                <Pressable
                  className="rounded-2xl border p-4"
                  key={quest.id}
                  onPress={() => setSelectedQuestId(quest.id)}
                  style={{
                    backgroundColor: graphiteTheme.surface,
                    borderColor:
                      highlightQuestId === quest.id
                        ? graphiteTheme.accent
                        : graphiteTheme.border,
                  }}
                >
                  <View className="flex-row gap-3">
                    <View className="pt-0.5">
                      {isDone ? (
                        <CheckCircle2
                          color={graphiteTheme.surface}
                          fill={graphiteTheme.green}
                          size={26}
                        />
                      ) : (
                        <Circle color={graphiteTheme.textMuted} size={26} />
                      )}
                    </View>

                    <View className="flex-1">
                      <Text
                        style={{
                          color: graphiteTheme.text,
                          fontSize: 14,
                          fontFamily: 'Inter_500Medium',
                          opacity: isDone ? 0.5 : 1,
                          textDecorationLine: isDone ? 'line-through' : 'none',
                        }}
                      >
                        {title}
                      </Text>

                      <View className="mt-2 flex-row flex-wrap items-center gap-2">
                        <View
                          className="rounded-full px-2 py-1"
                          style={{ backgroundColor: graphiteTheme.border }}
                        >
                          <Text
                            className="text-xs"
                            style={{
                              color: graphiteTheme.textMuted,
                              fontFamily: 'Inter_500Medium',
                            }}
                          >
                            {categoryLabel}
                          </Text>
                        </View>
                        <Text
                          className="text-xs"
                          style={{
                            color: graphiteTheme.textFaded,
                            fontFamily: 'Inter_400Regular',
                          }}
                        >
                          {tierLabel}
                        </Text>
                        <Text
                          className="text-xs"
                          style={{
                            color: graphiteTheme.textFaded,
                            fontFamily: 'Inter_400Regular',
                          }}
                        >
                          {timeLabel}
                        </Text>
                        <Text
                          className="text-xs"
                          style={{
                            color: graphiteTheme.green,
                            fontFamily: 'Inter_500Medium',
                          }}
                        >
                          {`$${savedAmount} saved`}
                        </Text>
                      </View>
                    </View>
                  </View>
                </Pressable>
              );
            })
          ) : (
            <View
              className="rounded-2xl border p-4"
              style={{ borderColor: graphiteTheme.border }}
            >
              <Text
                style={{
                  color: graphiteTheme.textMuted,
                  fontFamily: 'Inter_400Regular',
                }}
              >
                No quests match this filter.
              </Text>
            </View>
          )}
        </ScrollView>
      )}

      <Pressable
        className="absolute bottom-20 right-5 h-12 w-12 items-center justify-center rounded-full"
        onPress={() => setAddQuestOpen(true)}
        style={{ backgroundColor: graphiteTheme.accent }}
      >
        <Text
          style={{
            color: graphiteTheme.surface,
            fontSize: 26,
            lineHeight: 26,
            fontFamily: 'Inter_600SemiBold',
          }}
        >
          +
        </Text>
      </Pressable>

      <QuestDetailSheet
        markDoneDisabled={completeQuestMutation.isPending}
        onClose={() => setSelectedQuestId(null)}
        onMarkDone={() => {
          if (selectedQuest) {
            completeQuestMutation.mutate(selectedQuest);
          }
        }}
        quest={selectedQuest}
        template={selectedTemplate}
        visible={Boolean(selectedQuest)}
      />

      <AddQuestSheet
        onClose={() => setAddQuestOpen(false)}
        onCreated={async (questId) => {
          await queryClient.invalidateQueries({ queryKey: ['quests'] });
          setAddQuestOpen(false);
          listRef.current?.scrollTo({ y: 0, animated: true });
          setHighlightQuestId(questId);
          setTimeout(() => setHighlightQuestId(null), 2200);
        }}
        propertyId={propertiesQuery.data?.[0]?.id ?? null}
        visible={addQuestOpen}
      />

      {toastMessage ? (
        <View
          className="absolute bottom-6 self-center rounded-full px-4 py-2"
          style={{ backgroundColor: '#111827DD' }}
        >
          <Text
            style={{
              color: graphiteTheme.surface,
              fontFamily: 'Inter_500Medium',
            }}
          >
            {toastMessage}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
