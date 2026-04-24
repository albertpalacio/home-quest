import * as Notifications from 'expo-notifications';
import { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import type { UserQuestsRow } from '@/lib/schemas';
import { getQuestRemindersEnabled } from '@/lib/settings/reminders';

type ReminderQuest = Pick<
  UserQuestsRow,
  'id' | 'custom_title' | 'due_date' | 'status'
>;

const reminderKind = 'quest_due_reminder';

function buildReminderDate(dueDate: string) {
  const dueAtNine = new Date(`${dueDate}T09:00:00`);
  if (Number.isNaN(dueAtNine.getTime())) {
    return null;
  }

  const dayBeforeAtNine = new Date(dueAtNine);
  dayBeforeAtNine.setDate(dayBeforeAtNine.getDate() - 1);

  if (dayBeforeAtNine.getTime() > Date.now()) {
    return dayBeforeAtNine;
  }

  if (dueAtNine.getTime() > Date.now()) {
    return dueAtNine;
  }

  return null;
}

function questTitle(quest: ReminderQuest) {
  return quest.custom_title ?? 'Home task';
}

async function clearManagedReminders() {
  const pending = await Notifications.getAllScheduledNotificationsAsync();

  const managed = pending.filter(
    (item) => item.content.data?.kind === reminderKind,
  );

  await Promise.all(
    managed.map((item) =>
      Notifications.cancelScheduledNotificationAsync(item.identifier),
    ),
  );
}

export function useQuestReminders(quests: UserQuestsRow[] | undefined) {
  const [enabled, setEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;

    const load = async () => {
      const value = await getQuestRemindersEnabled();
      if (alive) {
        setEnabled(value);
      }
    };

    void load();

    return () => {
      alive = false;
    };
  }, []);

  const reminderQuests = useMemo(() => {
    return (quests ?? [])
      .filter((quest) => quest.status !== 'completed')
      .filter((quest) => Boolean(quest.due_date))
      .sort((a, b) =>
        a.due_date && b.due_date ? a.due_date.localeCompare(b.due_date) : 0,
      )
      .slice(0, 20);
  }, [quests]);

  useEffect(() => {
    if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
      return;
    }

    if (enabled === null) {
      return;
    }

    const syncReminders = async () => {
      await clearManagedReminders();

      if (!enabled) {
        return;
      }

      const existing = await Notifications.getPermissionsAsync();
      const permission = existing.granted
        ? existing
        : await Notifications.requestPermissionsAsync();

      if (!permission.granted) {
        return;
      }

      const scheduleTargets = reminderQuests.reduce<
        Array<{ quest: ReminderQuest; triggerDate: Date }>
      >((acc, quest) => {
        if (!quest.due_date) {
          return acc;
        }

        const triggerDate = buildReminderDate(quest.due_date);
        if (!triggerDate) {
          return acc;
        }

        acc.push({
          quest,
          triggerDate,
        });

        return acc;
      }, []);

      await Promise.all(
        scheduleTargets.map(({ quest, triggerDate }) =>
          Notifications.scheduleNotificationAsync({
            content: {
              title: 'Quest reminder',
              body: `${questTitle(quest)} is due soon.`,
              data: {
                kind: reminderKind,
                questId: quest.id,
              },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: triggerDate,
            },
          }),
        ),
      );
    };

    void syncReminders();
  }, [enabled, reminderQuests]);
}
