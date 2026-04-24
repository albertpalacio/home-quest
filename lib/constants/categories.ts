export const categories = [
  'Cleaning',
  'Maintenance',
  'Repairs',
  'Paperwork',
  'Outdoor',
] as const;

export type QuestCategory = (typeof categories)[number];
