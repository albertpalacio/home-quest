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
