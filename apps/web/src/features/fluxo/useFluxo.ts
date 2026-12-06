import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { dashboardKey } from '@/api/keys';
import type { Forecast, Horizon } from '@/api/types';

export function useFluxo(dias: Horizon) {
  return useQuery({
    queryKey: [...dashboardKey, 'forecast', dias],
    queryFn: ({ signal }) => api<Forecast>('/dashboard/forecast', { query: { days: dias }, signal }),
    placeholderData: keepPreviousData,
  });
}
