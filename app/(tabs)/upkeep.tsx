import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { CalendarDays } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddQuestSheet } from '@/components/quests/AddQuestSheet';
import { QuestDetailSheet } from '@/components/quests/QuestDetailSheet';
import { LinearCard } from '@/components/ui/LinearCard';
import { Text } from '@/components/ui/Text';
import {
  markQuestDoneAndCreateRecurringNext,
  updateQuestStatus,
} from '@/lib/api/quests';
import { graphiteTheme } from '@/lib/constants/theme';
import { useProperty } from '@/lib/hooks/useProperty';
import { useQuests } from '@/lib/hooks/useQuests';
import { useQuestTemplates } from '@/lib/hooks/useQuestTemplates';
import { assessRisk, RISK_BAND_COLORS, riskBand } from '@/lib/risk/engine';
import type { QuestTemplatesRow, UserQuestsRow } from '@/lib/schemas';

function formatCadence(cadence: QuestTemplatesRow['cadence']) {
  if (!cadence) {
    return 'One-time';
  }

  return cadence
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function isOverdue(date: string | null) {
  if (!date) {
    return false;
  }

  return new Date(date).getTime() < new Date().setHours(0, 0, 0, 0);
}

function formatDueDate(date: string | null) {
  if (!date) {
    return 'No due date';
  }

  return new Date(date).toLocaleDateString();
}

type RiskItem = {
  quest: UserQuestsRow;
  title: string;
  score: number;
  delayCost: number | null;
  factors: string[];
  confidence: 'low' | 'medium' | 'high';
};

function getSeasonalRecommendations(monthIndex: number) {
  if ([11, 0, 1].includes(monthIndex)) {
    return [
      'Inspect weather seals and drafts',
      'Service heating system and replace filters',
      'Check attic insulation and pipes',
    ];
  }

  if ([2, 3, 4].includes(monthIndex)) {
    return [
      'Inspect roof and gutters after winter',
      'Service A/C before warm season',
      'Check exterior drainage and grading',
    ];
  }

  if ([5, 6, 7].includes(monthIndex)) {
    return [
      'Clean condenser coils and vents',
      'Inspect irrigation for leaks',
      'Power wash exterior surfaces',
    ];
  }

  return [
    'Clean gutters and downspouts',
    'Check water heater and flush tank',
    'Test smoke and CO detectors',
  ];
}

export default function UpkeepScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const propertyQuery = useProperty();
  const propertyId = propertyQuery.data?.[0]?.id ?? null;
  const questsQuery = useQuests(propertyId);
  const templatesQuery = useQuestTemplates();

  const [selectedQuestId, setSelectedQuestId] = useState<string | null>(null);
  const [addSheetOpen, setAddSheetOpen] = useState(false);

  const templatesById = useMemo(
    () => new Map((templatesQuery.data ?? []).map((item) => [item.id, item])),
    [templatesQuery.data],
  );

  const recurringQuests = useMemo(() => {
    const ninetyDays = new Date();
    ninetyDays.setDate(ninetyDays.getDate() + 90);

    return (questsQuery.data ?? [])
      .filter((quest) => quest.status !== 'completed')
      .filter((quest) => {
        if (!quest.template_id || !quest.due_date) {
          return false;
        }

        const template = templatesById.get(quest.template_id);
        if (!template?.cadence) {
          return false;
        }

        const due = new Date(quest.due_date);
        return due.getTime() <= ninetyDays.getTime();
      })
      .sort((a, b) => {
        const aTime = a.due_date
          ? new Date(a.due_date).getTime()
          : Number.MAX_SAFE_INTEGER;
        const bTime = b.due_date
          ? new Date(b.due_date).getTime()
          : Number.MAX_SAFE_INTEGER;

        return aTime - bTime;
      });
  }, [questsQuery.data, templatesById]);

  const stats = useMemo(() => {
    const now = new Date();
    const month = now.getMonth();
    const year = now.getFullYear();

    const recurring = (questsQuery.data ?? []).filter((quest) => {
      if (!quest.template_id || !quest.due_date) {
        return false;
      }

      return Boolean(templatesById.get(quest.template_id)?.cadence);
    });

    const overdue = recurring.filter((quest) =>
      isOverdue(quest.due_date),
    ).length;
    const thisMonth = recurring.filter((quest) => {
      if (!quest.due_date) {
        return false;
      }

      const due = new Date(quest.due_date);
      return due.getMonth() === month && due.getFullYear() === year;
    }).length;

    const thisYear = recurring.filter((quest) => {
      if (!quest.due_date) {
        return false;
      }

      return new Date(quest.due_date).getFullYear() === year;
    }).length;

    return { overdue, thisMonth, thisYear };
  }, [questsQuery.data, templatesById]);

  const seasonalRecommendations = useMemo(() => {
    return getSeasonalRecommendations(new Date().getMonth());
  }, []);

  const calendarByMonth = useMemo(() => {
    const groups = new Map<string, typeof recurringQuests>();
    recurringQuests.forEach((quest) => {
      if (!quest.due_date) {
        return;
      }

      const date = new Date(quest.due_date);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const rows = groups.get(key) ?? [];
      groups.set(key, [...rows, quest]);
    });

    return [...groups.entries()].sort((a, b) => (a[0] > b[0] ? 1 : -1));
  }, [recurringQuests]);

  const riskQueue = useMemo(() => {
    return recurringQuests
      .map((quest) => {
        const template = quest.template_id
          ? (templatesById.get(quest.template_id) ?? null)
          : null;
        const assessment = assessRisk(quest, template);
        if (!assessment.eligible) return null;
        return {
          quest,
          title: quest.custom_title ?? template?.title ?? 'Untitled quest',
          score: assessment.score,
          delayCost: assessment.delayCost,
          factors: assessment.factors,
          confidence: assessment.confidence,
        } satisfies RiskItem;
      })
      .filter((item): item is RiskItem => item !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }, [recurringQuests, templatesById]);

  const selectedQuest = useMemo(() => {
    if (!selectedQuestId) {
      return null;
    }

    return (
      (questsQuery.data ?? []).find((quest) => quest.id === selectedQuestId) ??
      null
    );
  }, [questsQuery.data, selectedQuestId]);

  const selectedTemplate = selectedQuest?.template_id
    ? (templatesById.get(selectedQuest.template_id) ?? null)
    : null;

  const beginMutation = useMutation({
    mutationFn: (questId: string) =>
      updateQuestStatus({ questId, status: 'in_progress' }),
    onSuccess: async (updated) => {
      await queryClient.invalidateQueries({ queryKey: ['quests'] });
      setSelectedQuestId(updated.id);
    },
  });

  const markDoneMutation = useMutation({
    mutationFn: async (quest: UserQuestsRow) =>
      markQuestDoneAndCreateRecurringNext({
        quest,
        template: quest.template_id
          ? (templatesById.get(quest.template_id) ?? null)
          : null,
      }),
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ['quests'] });
      setSelectedQuestId(null);
    },
  });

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
          Upkeep
        </Text>

        <View className="flex-row gap-2">
          <LinearCard className="flex-1 rounded-lg border p-3">
            <Text
              className="text-xs"
              style={{ color: graphiteTheme.textFaded }}
            >
              Overdue
            </Text>
            <Text
              style={{
                color: graphiteTheme.red,
                fontSize: 24,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              {stats.overdue}
            </Text>
          </LinearCard>
          <LinearCard className="flex-1 rounded-lg border p-3">
            <Text
              className="text-xs"
              style={{ color: graphiteTheme.textFaded }}
            >
              This Month
            </Text>
            <Text
              style={{
                color: graphiteTheme.amber,
                fontSize: 24,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              {stats.thisMonth}
            </Text>
          </LinearCard>
          <LinearCard className="flex-1 rounded-lg border p-3">
            <Text
              className="text-xs"
              style={{ color: graphiteTheme.textFaded }}
            >
              This Year
            </Text>
            <Text
              style={{
                color: graphiteTheme.green,
                fontSize: 24,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              {stats.thisYear}
            </Text>
          </LinearCard>
        </View>

        <Text
          style={{
            color: graphiteTheme.text,
            fontSize: 18,
            fontFamily: 'Inter_600SemiBold',
          }}
        >
          Coming Up
        </Text>

        {riskQueue.length > 0 ? (
          <LinearCard className="rounded-lg border p-3">
            <Text
              style={{
                color: graphiteTheme.text,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              Risk-first Queue
            </Text>
            <View className="mt-2 gap-2">
              {riskQueue.map((item) => {
                const band = riskBand(item.score);
                const colors = RISK_BAND_COLORS[band];
                return (
                  <Pressable
                    className="rounded-lg border px-3 py-2"
                    key={item.quest.id}
                    onPress={() => setSelectedQuestId(item.quest.id)}
                    style={{
                      borderColor: colors.border,
                      backgroundColor: colors.bg,
                    }}
                  >
                    <View className="flex-row items-center justify-between">
                      <Text
                        numberOfLines={1}
                        style={{
                          color: graphiteTheme.text,
                          fontFamily: 'Inter_500Medium',
                          flex: 1,
                        }}
                      >
                        {item.title}
                      </Text>
                      <View
                        className="ml-2 rounded-full px-2 py-0.5"
                        style={{ backgroundColor: colors.border }}
                      >
                        <Text
                          className="text-xs"
                          style={{
                            color: colors.text,
                            fontFamily: 'Inter_600SemiBold',
                          }}
                        >
                          {band.toUpperCase()}
                        </Text>
                      </View>
                    </View>
                    {item.factors.length > 0 && (
                      <View className="mt-1 flex-row flex-wrap gap-1">
                        {item.factors.map((f) => (
                          <View
                            key={f}
                            className="rounded-full border px-2 py-0.5"
                            style={{ borderColor: colors.border }}
                          >
                            <Text
                              className="text-xs"
                              style={{ color: colors.text }}
                            >
                              {f}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}
                    {item.delayCost != null && (
                      <Text
                        className="mt-1 text-xs"
                        style={{
                          color: colors.text,
                          fontFamily: 'Inter_400Regular',
                        }}
                      >
                        {`Estimated cost of delay: $${item.delayCost}`}
                      </Text>
                    )}
                    {item.confidence === 'low' && (
                      <Text
                        className="mt-0.5 text-xs"
                        style={{ color: graphiteTheme.textFaded }}
                      >
                        Limited data — score may change as info is added
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
            <Text
              className="mt-2 text-xs"
              style={{ color: graphiteTheme.textMuted }}
            >
              Score = tier + overdue days + category hazard. Cost shown only
              from template data.
            </Text>
          </LinearCard>
        ) : null}

        <LinearCard className="rounded-lg border p-3">
          <Text
            style={{
              color: graphiteTheme.text,
              fontFamily: 'Inter_600SemiBold',
            }}
          >
            Seasonal Smart Plan
          </Text>
          <View className="mt-2 gap-2">
            {seasonalRecommendations.map((line) => (
              <Text
                key={line}
                style={{
                  color: graphiteTheme.textMuted,
                  fontFamily: 'Inter_400Regular',
                }}
              >
                • {line}
              </Text>
            ))}
          </View>
        </LinearCard>

        {calendarByMonth.length > 0 ? (
          <LinearCard className="rounded-lg border p-3">
            <Text
              style={{
                color: graphiteTheme.text,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              Maintenance Calendar
            </Text>
            <View className="mt-2 gap-3">
              {calendarByMonth.slice(0, 4).map(([key, rows]) => {
                const label = new Date(`${key}-01T00:00:00`).toLocaleDateString(
                  undefined,
                  { month: 'long', year: 'numeric' },
                );
                return (
                  <View key={key}>
                    <Text
                      className="text-xs"
                      style={{
                        color: graphiteTheme.textFaded,
                        fontFamily: 'Inter_600SemiBold',
                      }}
                    >
                      {label.toUpperCase()}
                    </Text>
                    <Text
                      className="mt-1"
                      style={{
                        color: graphiteTheme.textMuted,
                        fontFamily: 'Inter_400Regular',
                      }}
                    >
                      {`${rows.length} task${rows.length === 1 ? '' : 's'} due`}
                    </Text>
                  </View>
                );
              })}
            </View>
          </LinearCard>
        ) : null}

        {recurringQuests.length === 0 ? (
          <LinearCard className="rounded-lg border p-3">
            <Text
              style={{
                color: graphiteTheme.textMuted,
                fontFamily: 'Inter_400Regular',
              }}
            >
              No recurring tasks yet
            </Text>
            <Pressable
              className="mt-3 self-start rounded-full border px-3 py-2"
              onPress={() => setAddSheetOpen(true)}
              style={{ borderColor: graphiteTheme.borderStrong }}
            >
              <Text
                style={{
                  color: graphiteTheme.textMuted,
                  fontFamily: 'Inter_500Medium',
                }}
              >
                Add one
              </Text>
            </Pressable>
          </LinearCard>
        ) : (
          recurringQuests.map((quest) => {
            const template = quest.template_id
              ? templatesById.get(quest.template_id)
              : null;
            const overdue = isOverdue(quest.due_date);
            const title =
              quest.custom_title ?? template?.title ?? 'Untitled quest';

            return (
              <LinearCard className="rounded-lg border p-3" key={quest.id}>
                <View
                  className="rounded-md px-3 py-2"
                  style={{
                    borderLeftWidth: 3,
                    borderLeftColor: overdue
                      ? graphiteTheme.red
                      : graphiteTheme.border,
                  }}
                >
                  <Text
                    style={{
                      color: graphiteTheme.text,
                      fontFamily: 'Inter_600SemiBold',
                    }}
                  >
                    {title}
                  </Text>
                  <View className="mt-1 flex-row items-center gap-1.5">
                    <CalendarDays
                      color={
                        overdue ? graphiteTheme.red : graphiteTheme.textMuted
                      }
                      size={14}
                    />
                    <Text
                      className="text-xs"
                      style={{
                        color: overdue
                          ? graphiteTheme.red
                          : graphiteTheme.textMuted,
                        fontFamily: 'Inter_500Medium',
                      }}
                    >
                      {formatDueDate(quest.due_date)}
                    </Text>
                  </View>
                  <Text
                    className="mt-1 text-xs"
                    style={{ color: graphiteTheme.textFaded }}
                  >
                    {formatCadence(template?.cadence ?? null)}
                  </Text>
                </View>

                <Pressable
                  className="mt-3 self-start rounded-full px-3 py-2"
                  onPress={() => beginMutation.mutate(quest.id)}
                  style={{ backgroundColor: graphiteTheme.accentBg }}
                >
                  <Text
                    style={{
                      color: graphiteTheme.accent,
                      fontFamily: 'Inter_600SemiBold',
                    }}
                  >
                    Begin
                  </Text>
                </Pressable>
              </LinearCard>
            );
          })
        )}
      </ScrollView>

      <QuestDetailSheet
        markDoneDisabled={markDoneMutation.isPending}
        onClose={() => setSelectedQuestId(null)}
        onMarkDone={() => {
          if (selectedQuest) {
            markDoneMutation.mutate(selectedQuest);
          }
        }}
        quest={selectedQuest}
        template={selectedTemplate}
        visible={Boolean(selectedQuest)}
      />

      <AddQuestSheet
        onClose={() => setAddSheetOpen(false)}
        onCreated={async () => {
          setAddSheetOpen(false);
          await queryClient.invalidateQueries({ queryKey: ['quests'] });
          router.push('/(tabs)/quests');
        }}
        propertyId={propertyId}
        quickCapture
        visible={addSheetOpen}
      />
    </View>
  );
}
