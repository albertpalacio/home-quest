import type { QuestTemplatesRow } from '@/lib/schemas';

export const tierXpValues: Record<QuestTemplatesRow['tier'], number> = {
  quick_job: 30,
  weekend_job: 60,
  big_job: 120,
  investigate: 40,
  hire_pro: 80,
};
