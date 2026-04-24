import { z } from 'zod';

import { questCategorySchema, questTierSchema } from './db-enums';

export const addQuestSchema = z.object({
  title: z
    .string()
    .min(1, 'Title is required')
    .max(200, 'Title must be 200 characters or fewer'),
  notes: z.string().optional(),
  category: questCategorySchema.default('interior'),
  tier: questTierSchema.default('quick_job'),
  dueDate: z.string().nullable().default(null),
  estimatedTime: z.string().optional(),
});

export type AddQuestInput = z.infer<typeof addQuestSchema>;
