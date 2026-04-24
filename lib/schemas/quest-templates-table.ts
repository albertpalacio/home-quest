import { z } from 'zod';

import {
  questCadenceSchema,
  questCategorySchema,
  questTierSchema,
} from './db-enums';

export const questTemplatesSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  category: questCategorySchema,
  tier: questTierSchema,
  difficulty: z.number().int().min(1).max(5),
  xp: z.number().int(),
  time_estimate: z.string().nullable(),
  money_saved_estimate: z.number().int().nullable(),
  cost_estimate: z.string().nullable(),
  safety_note: z.string().nullable(),
  cadence: questCadenceSchema.nullable(),
  source: z.string().nullable(),
  is_active: z.boolean(),
  required_features: z.array(z.string()),
  min_year_built: z.number().int().nullable(),
  max_year_built: z.number().int().nullable(),
  climate_zones: z.array(z.string()),
  created_at: z.string().datetime({ offset: true }),
});

export type QuestTemplatesRow = z.infer<typeof questTemplatesSchema>;
