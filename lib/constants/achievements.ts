import { addMonths, endOfDay, isAfter, isBefore, parseISO } from 'date-fns';

import type { QuestTemplatesRow, UserQuestsRow } from '@/lib/schemas';
import { parseCustomQuestMetadata } from '@/lib/utils/custom-quest';

export type AchievementCheckContext = {
  quests: UserQuestsRow[];
  templatesById: Map<string, QuestTemplatesRow>;
  photoCount: number;
  propertyCreatedAt: string | null;
};

export type StaticAchievement = {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  check: (context: AchievementCheckContext) => boolean;
};

function getCompletedQuests(quests: UserQuestsRow[]) {
  return quests.filter((quest) => quest.status === 'completed');
}

function getTemplateForQuest(
  quest: UserQuestsRow,
  templatesById: Map<string, QuestTemplatesRow>,
) {
  if (!quest.template_id) {
    return null;
  }

  return templatesById.get(quest.template_id) ?? null;
}

function isRecurring(template: QuestTemplatesRow | null) {
  return Boolean(template?.cadence);
}

function isCompletedOnTime(quest: UserQuestsRow) {
  if (!quest.completed_at || !quest.due_date) {
    return false;
  }

  return isBefore(
    parseISO(quest.completed_at),
    endOfDay(parseISO(quest.due_date)),
  );
}

export const staticAchievements: StaticAchievement[] = [
  {
    id: 'a3f6d2dc-8a67-4f8e-9f8d-741f2e9c9141',
    slug: 'first-step',
    name: 'First Step',
    description: 'Complete your first quest.',
    icon: '✨',
    check: ({ quests }) => getCompletedQuests(quests).length >= 1,
  },
  {
    id: 'f018a7d8-907a-4ff7-b8fe-4d4d970f8b6b',
    slug: 'handy',
    name: 'Handy',
    description: 'Complete 10 quests.',
    icon: '🛠️',
    check: ({ quests }) => getCompletedQuests(quests).length >= 10,
  },
  {
    id: '7f5831f9-c34d-4bcf-b75c-01d4f29bcbbe',
    slug: 'veteran',
    name: 'Veteran',
    description: 'Complete 50 quests.',
    icon: '🏅',
    check: ({ quests }) => getCompletedQuests(quests).length >= 50,
  },
  {
    id: '2a4adbb7-1f61-4ed6-b280-1dfa3fdb5d36',
    slug: 'saver',
    name: 'Saver',
    description: 'Save $500 total.',
    icon: '💵',
    check: ({ quests, templatesById }) => {
      const saved = getCompletedQuests(quests).reduce((sum, quest) => {
        const template = getTemplateForQuest(quest, templatesById);
        return sum + (template?.money_saved_estimate ?? 0);
      }, 0);

      return saved >= 500;
    },
  },
  {
    id: '6d743fce-6fb1-4db5-9d36-51e1247f7287',
    slug: 'big-saver',
    name: 'Big Saver',
    description: 'Save $2000 total.',
    icon: '💰',
    check: ({ quests, templatesById }) => {
      const saved = getCompletedQuests(quests).reduce((sum, quest) => {
        const template = getTemplateForQuest(quest, templatesById);
        return sum + (template?.money_saved_estimate ?? 0);
      }, 0);

      return saved >= 2000;
    },
  },
  {
    id: '511966f6-a344-4e06-b212-319b4ce63ea7',
    slug: 'investigator',
    name: 'Investigator',
    description: 'Complete 5 investigations.',
    icon: '🕵️',
    check: ({ quests, templatesById }) => {
      const count = getCompletedQuests(quests).filter((quest) => {
        const template = getTemplateForQuest(quest, templatesById);

        if (template?.tier === 'investigate') {
          return true;
        }

        const meta = parseCustomQuestMetadata(quest.notes);
        return meta?.custom?.tier === 'investigate';
      }).length;

      return count >= 5;
    },
  },
  {
    id: '5f0b89d5-df6a-46aa-b12f-cfb10413fef3',
    slug: 'season-ready',
    name: 'Season Ready',
    description: 'Complete all pool or all yard quests.',
    icon: '🌤️',
    check: ({ quests, templatesById }) => {
      const withTemplate = quests
        .map((quest) => ({
          quest,
          template: getTemplateForQuest(quest, templatesById),
        }))
        .filter((entry) => Boolean(entry.template));

      const poolQuests = withTemplate.filter(
        (entry) => entry.template?.category === 'pool',
      );
      const yardQuests = withTemplate.filter(
        (entry) => entry.template?.category === 'yard',
      );

      const poolDone =
        poolQuests.length > 0 &&
        poolQuests.every((entry) => entry.quest.status === 'completed');
      const yardDone =
        yardQuests.length > 0 &&
        yardQuests.every((entry) => entry.quest.status === 'completed');

      return poolDone || yardDone;
    },
  },
  {
    id: 'b455fdf7-7eb3-49f7-91f5-fa46cfbf97ef',
    slug: 'on-schedule',
    name: 'On Schedule',
    description: 'Complete 10 recurring tasks on time.',
    icon: '📅',
    check: ({ quests, templatesById }) => {
      const count = getCompletedQuests(quests).filter((quest) => {
        const template = getTemplateForQuest(quest, templatesById);
        return isRecurring(template) && isCompletedOnTime(quest);
      }).length;

      return count >= 10;
    },
  },
  {
    id: 'a2d2b7bf-c3ef-4692-8507-89813de530e2',
    slug: 'documented',
    name: 'Documented',
    description: 'Upload 20 photos.',
    icon: '📸',
    check: ({ photoCount }) => photoCount >= 20,
  },
  {
    id: 'f7482a7d-e973-4785-92a2-d4d4e960ef8e',
    slug: 'flip-survivor',
    name: 'Flip Survivor',
    description: 'Complete 15 tasks in your first 6 months.',
    icon: '🏠',
    check: ({ quests, propertyCreatedAt }) => {
      if (!propertyCreatedAt) {
        return false;
      }

      const start = parseISO(propertyCreatedAt);
      const end = addMonths(start, 6);

      const count = getCompletedQuests(quests).filter((quest) => {
        if (!quest.completed_at) {
          return false;
        }

        const completed = parseISO(quest.completed_at);
        return !isBefore(completed, start) && !isAfter(completed, end);
      }).length;

      return count >= 15;
    },
  },
];
