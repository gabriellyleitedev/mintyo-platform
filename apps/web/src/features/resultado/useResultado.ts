import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { dashboardKey } from '@/api/keys';
import type { MonthResult } from '@/api/types';

// Resultado do mês pronto da API (GET /dashboard/result). Sem mês, a API usa o mês de hoje.
// Ao trocar de mês, mostra o anterior até chegar o novo.
export function useResultado(mes: string | null) {
  return useQuery({
    queryKey: [...dashboardKey, 'result', mes],
    queryFn: ({ signal }) => api<MonthResult>('/dashboard/result', { query: mes ? { month: mes } : {}, signal }),
    placeholderData: keepPreviousData,
  });
}

/** "2026-01" − 1 = "2025-12" */
export function somarMeses(mes: string, delta: number): string {
  const [ano, m] = mes.split('-').map(Number);
  const indice = ano * 12 + (m - 1) + delta;
  return `${Math.floor(indice / 12)}-${String((indice % 12) + 1).padStart(2, '0')}`;
}
