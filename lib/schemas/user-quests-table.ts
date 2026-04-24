import { z } from 'zod';

import { userQuestStatusSchema } from './db-enums';

export const userQuestsSchema = z.object({
  id: z.string().uuid(),
  property_id: z.string().uuid(),
  template_id: z.string().uuid().nullable(),
  custom_title: z.string().nullable(),
  custom_description: z.string().nullable(),
  status: userQuestStatusSchema,
  completed_at: z.string().datetime({ offset: true }).nullable(),
  notes: z.string().nullable(),
  actual_cost: z.number().nullable(),
  actual_time_minutes: z.number().int().nullable(),
  due_date: z.string().date().nullable(),
  is_custom: z.boolean(),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});

export type UserQuestsRow = z.infer<typeof userQuestsSchema>;
