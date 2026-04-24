import { useQuery } from '@tanstack/react-query';

import { getProperties } from '@/lib/api/properties';

export function useProperty() {
  return useQuery({
    queryKey: ['properties'],
    queryFn: getProperties,
  });
}
