import { z } from 'zod';

import { categories } from '@/lib/constants/categories';

export const questSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1),
  description: z.string().default(''),
  category: z.enum(categories),
  xpReward: z.number().int().nonnegative().default(25),
  dueAt: z.string().datetime({ offset: true }).optional(),
  completedAt: z.string().datetime({ offset: true }).optional(),
  propertyId: z.string().uuid().optional(),
});

export type Quest = z.infer<typeof questSchema>;
