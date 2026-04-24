import { tierXpValues } from '@/lib/constants/xp';
import type {
  QuestCategory,
  QuestTemplatesRow,
  UserQuestsRow,
} from '@/lib/schemas';

type CustomQuestMetadata = {
  custom?: {
    category?: QuestCategory;
    tier?: QuestTemplatesRow['tier'];
    xp?: number;
    estimatedTime?: string | null;
  };
  notes?: string | null;
};

export function parseCustomQuestMetadata(notes: string | null | undefined) {
  if (!notes) {
    return null;
  }

  try {
    const parsed = JSON.parse(notes) as CustomQuestMetadata;
    return parsed;
  } catch {
    return null;
  }
}

export function getQuestXpFromMetadata(
  quest: UserQuestsRow,
  template: Pick<QuestTemplatesRow, 'tier' | 'xp'> | null | undefined,
) {
  if (template?.tier) {
    return tierXpValues[template.tier];
  }

  const meta = parseCustomQuestMetadata(quest.notes);

  if (meta?.custom?.tier) {
    return tierXpValues[meta.custom.tier];
  }

  if (meta?.custom?.xp !== undefined) {
    return meta.custom.xp;
  }

  return 0;
}
