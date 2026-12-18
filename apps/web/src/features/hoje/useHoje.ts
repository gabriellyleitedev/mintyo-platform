import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { TodayBoard } from '../../../../api/src/domain/today';
import { api } from '@/api/client';
import { dashboardKey } from '@/api/keys';
import { useVisao } from '@/context/visao';

export type { ActionItem, TodayAction, TodayBoard } from '../../../../api/src/domain/today';

export function useHoje() {
  const { escopo } = useVisao();
  return useQuery({
    queryKey: [...dashboardKey, 'today', escopo],
    queryFn: ({ signal }) => api<TodayBoard>('/dashboard/today', { query: { accounts: escopo }, signal }),
  });
}

export function useRegistrarCobranca() {
  const queryClient = useQueryClient();
  return (transactionId: string) =>
    api('/charges', { method: 'POST', body: { transactionId } })
      .then(() => queryClient.invalidateQueries({ queryKey: dashboardKey }))
      .catch(() => undefined);
}
