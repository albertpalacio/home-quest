import { levels } from '@/lib/constants/levels';

export function getLevelFromXp(xp: number) {
  const matched =
    [...levels].reverse().find((entry) => xp >= entry.requiredXp) ?? levels[0];
  const nextLevel = levels.find((entry) => entry.level === matched.level + 1);

  return {
    ...matched,
    nextLevel,
    progressToNext: nextLevel
      ? Math.min(
          1,
          (xp - matched.requiredXp) /
            (nextLevel.requiredXp - matched.requiredXp),
        )
      : 1,
  };
}
