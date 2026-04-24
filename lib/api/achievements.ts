import { getSupabaseClient } from '@/lib/api/supabase';
import {
  type AchievementCheckContext,
  staticAchievements,
} from '@/lib/constants/achievements';
import {
  type UserAchievementsRow,
  userAchievementsSchema,
} from '@/lib/schemas';

export async function getUserAchievements(userId: string) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('user_achievements')
    .select('*')
    .eq('user_id', userId)
    .order('earned_at', { ascending: false });

  if (error) {
    throw error;
  }

  return userAchievementsSchema.array().parse(data ?? []);
}

export async function getQuestPhotoCount() {
  const supabase = getSupabaseClient();
  const { count, error } = await supabase
    .from('quest_photos')
    .select('id', { count: 'exact', head: true });

  if (error) {
    throw error;
  }

  return count ?? 0;
}

export async function awardAchievements(params: {
  userId: string;
  context: AchievementCheckContext;
}) {
  const existing = await getUserAchievements(params.userId);
  const earnedSet = new Set(existing.map((row) => row.achievement_id));

  const newlyEarned = staticAchievements.filter(
    (achievement) =>
      !earnedSet.has(achievement.id) && achievement.check(params.context),
  );

  if (newlyEarned.length === 0) {
    return [];
  }

  const supabase = getSupabaseClient();
  const payload = newlyEarned.map((achievement) => ({
    user_id: params.userId,
    achievement_id: achievement.id,
  }));

  const { data, error } = await supabase
    .from('user_achievements')
    .upsert(payload, { onConflict: 'user_id,achievement_id' })
    .select('*');

  if (error) {
    throw error;
  }

  const inserted = userAchievementsSchema.array().parse(data ?? []);
  const insertedSet = new Set(inserted.map((row) => row.achievement_id));

  return newlyEarned.filter((achievement) => insertedSet.has(achievement.id));
}

export function buildAchievementProgress(params: {
  userAchievements: UserAchievementsRow[];
}) {
  const earnedSet = new Set(
    params.userAchievements.map((row) => row.achievement_id),
  );
  const earnedAtById = new Map(
    params.userAchievements.map((row) => [row.achievement_id, row.earned_at]),
  );

  return staticAchievements.map((achievement) => ({
    ...achievement,
    earned: earnedSet.has(achievement.id),
    earnedAt: earnedAtById.get(achievement.id) ?? null,
  }));
}
