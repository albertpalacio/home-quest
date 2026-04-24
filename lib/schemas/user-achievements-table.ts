import { z } from 'zod';

export const userAchievementsSchema = z.object({
  user_id: z.string().uuid(),
  achievement_id: z.string().uuid(),
  earned_at: z.string().datetime({ offset: true }),
});

export type UserAchievementsRow = z.infer<typeof userAchievementsSchema>;
