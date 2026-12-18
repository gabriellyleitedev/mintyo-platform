import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { dashboardKey } from '@/api/keys';
import { useVisao } from '@/context/visao';
import type { MonthResult } from '@/api/types';

export function useResultado(mes: string | null) {
  const { escopo } = useVisao();
  return useQuery({
    queryKey: [...dashboardKey, 'result', mes, escopo],
    queryFn: ({ signal }) => api<MonthResult>('/dashboard/result', { query: { month: mes ?? undefined, accounts: escopo }, signal }),
    placeholderData: keepPreviousData,
  });
}

export function somarMeses(mes: string, delta: number): string {
  const [ano, m] = mes.split('-').map(Number);
  const indice = ano * 12 + (m - 1) + delta;
  return `${Math.floor(indice / 12)}-${String((indice % 12) + 1).padStart(2, '0')}`;
}
