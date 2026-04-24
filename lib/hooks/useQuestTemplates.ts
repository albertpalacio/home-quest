import { useQuery } from '@tanstack/react-query';

import { getQuestTemplates } from '@/lib/api/quests';

export function useQuestTemplates() {
  return useQuery({
    queryKey: ['quest-templates'],
    queryFn: getQuestTemplates,
  });
}
