import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { toLancamento } from '@/api/transactions';
import type { Overview, PendingGroup, WeekSummary } from '@/api/types';
import { dashboardKey } from '@/api/keys';
import type { DataISO } from '@/domain/datas';

const ponto = (p: Overview['balanceSeries'][number]) => ({ data: p.date, saldo: p.balance, movimento: p.movement });
const grupo = (g: PendingGroup) => ({ itens: g.items.map(toLancamento), total: g.total });
const semana = (s: WeekSummary) => ({
  inicio: s.start,
  fim: s.end,
  entrou: s.income,
  saiu: s.expenses,
  sobrou: s.result,
  aReceber: s.plannedIncome,
  aPagar: s.plannedExpenses,
  dias: s.days.map((d) => ({ data: d.date, entrou: d.income, saiu: d.expenses, aReceber: d.plannedIncome, aPagar: d.plannedExpenses })),
});

// Converte a Visão Geral da API para o formato que os cartões já usam (centavos, nomes em português).
export function paraResumo(o: Overview) {
  const serie30 = o.balanceSeries.map(ponto);
  return {
    temLancamentos: o.hasTransactions,
    saldo: o.balance,
    /** Quanto o saldo mudou desde o fim do mês anterior */
    variacaoMes: o.monthChange,
    mes: { entradas: o.month.income, saidas: o.month.expenses, investimentos: o.month.investments, resultado: o.month.result },
    serie14: serie30.slice(-14),
    serie30,
    semana: { atual: semana(o.week.current), anterior: semana(o.week.previous) },
    pendencias: { atrasadas: grupo(o.pending.overdue), vencemHoje: grupo(o.pending.dueToday), proximos7Dias: grupo(o.pending.next7Days) },
    ultimos: o.recent.map(toLancamento),
  };
}

export type ResumoFinanceiro = ReturnType<typeof paraResumo>;

// Os números vêm prontos da API (GET /dashboard/overview). Ao trocar de dia, mostra o anterior até chegar o novo.
export function useResumoFinanceiro(hoje: DataISO) {
  return useQuery({
    queryKey: [...dashboardKey, 'overview', hoje],
    queryFn: ({ signal }) => api<Overview>('/dashboard/overview', { query: { date: hoje }, signal }),
    select: paraResumo,
    placeholderData: keepPreviousData,
  });
}
