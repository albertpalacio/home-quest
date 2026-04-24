import { getLevelFromXp } from '@/lib/utils/xp';

export function useLevel(xp: number) {
  return getLevelFromXp(xp);
}
