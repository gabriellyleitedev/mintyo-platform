import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { dashboardKey } from '@/api/keys';
import { useVisao } from '@/context/visao';
import type { JourneyResponse } from '@/api/types';

export function useJornada() {
  const { escopo } = useVisao();
  return useQuery({
    queryKey: [...dashboardKey, 'journey', escopo],
    queryFn: ({ signal }) => api<JourneyResponse>('/dashboard/journey', { query: { accounts: escopo }, signal }),
  });
}
