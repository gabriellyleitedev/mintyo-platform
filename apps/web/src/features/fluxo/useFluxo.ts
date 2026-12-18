import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { dashboardKey } from '@/api/keys';
import { useVisao } from '@/context/visao';
import type { Forecast, Horizon } from '@/api/types';

export function useFluxo(dias: Horizon) {
  const { escopo } = useVisao();
  return useQuery({
    queryKey: [...dashboardKey, 'forecast', dias, escopo],
    queryFn: ({ signal }) => api<Forecast>('/dashboard/forecast', { query: { days: dias, accounts: escopo }, signal }),
    placeholderData: keepPreviousData,
  });
}
