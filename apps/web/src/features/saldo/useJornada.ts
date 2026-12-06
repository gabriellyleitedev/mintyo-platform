import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { dashboardKey } from '@/api/keys';
import type { JourneyResponse } from '@/api/types';

export function useJornada() {
  return useQuery({
    queryKey: [...dashboardKey, 'journey'],
    queryFn: ({ signal }) => api<JourneyResponse>('/dashboard/journey', { signal }),
  });
}
