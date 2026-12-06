import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { TodayBoard } from '../../../../api/src/domain/today';
import { api } from '@/api/client';
import { dashboardKey } from '@/api/keys';

export type { ActionItem, TodayAction, TodayBoard } from '../../../../api/src/domain/today';

export function useHoje() {
  return useQuery({
    queryKey: [...dashboardKey, 'today'],
    queryFn: ({ signal }) => api<TodayBoard>('/dashboard/today', { signal }),
  });
}

/** Registra que a entrada foi cobrada: é o que permite mostrar o dinheiro recuperado */
export function useRegistrarCobranca() {
  const queryClient = useQueryClient();
  return (transactionId: string) =>
    api('/charges', { method: 'POST', body: { transactionId } })
      .then(() => queryClient.invalidateQueries({ queryKey: dashboardKey }))
      .catch(() => undefined);
}
