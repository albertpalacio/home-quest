import { useQuery } from '@tanstack/react-query';

import { getQuests } from '@/lib/api/quests';

export function useQuests(propertyId: string | null) {
  return useQuery({
    queryKey: ['quests', propertyId],
    queryFn: () => getQuests(propertyId ?? ''),
    enabled: Boolean(propertyId),
    staleTime: 60_000,
  });
}
