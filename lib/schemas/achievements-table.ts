import { z } from 'zod';

export const achievementsSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  icon: z.string().nullable(),
  check_fn: z.string().nullable(),
});

export type AchievementsRow = z.infer<typeof achievementsSchema>;
