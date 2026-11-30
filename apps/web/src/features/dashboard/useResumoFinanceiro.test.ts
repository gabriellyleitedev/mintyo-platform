import { describe, expect, it } from 'vitest';
import type { Overview } from '@/api/types';
import { paraResumo } from './useResumoFinanceiro';

const serie = Array.from({ length: 30 }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, '0')}`, balance: i * 100, movement: 100 }));

const overview: Overview = {
  date: '2026-11-30',
  hasTransactions: true,
  balance: 2900,
  monthChange: 25,
  month: { income: 50050, expenses: 20025, investments: 30000, result: 30025 },
  balanceSeries: serie,
  pending: { overdue: { items: [], total: 0 }, dueToday: { items: [], total: 0 }, next7Days: { items: [], total: 0 } },
  recent: [],
  week: {
    current: {
      start: '2026-11-30', end: '2026-12-06', income: 900, expenses: 400, result: 500, plannedIncome: 300, plannedExpenses: 100,
      days: [{ date: '2026-11-30', income: 900, expenses: 400, plannedIncome: 0, plannedExpenses: 0 }],
    },
    previous: { start: '2026-11-23', end: '2026-11-29', income: 0, expenses: 0, result: 0, plannedIncome: 0, plannedExpenses: 0, days: [] },
  },
};

describe('paraResumo', () => {
  it('traduz os totais do mês e a variação', () => {
    expect(paraResumo(overview)).toMatchObject({
      temLancamentos: true,
      saldo: 2900,
      variacaoMes: 25,
      mes: { entradas: 50050, saidas: 20025, investimentos: 30000, resultado: 30025 },
    });
  });

  it('as barras do saldo são os últimos 14 dias da série de 30', () => {
    const r = paraResumo(overview);
    expect(r.serie30).toHaveLength(30);
    expect(r.serie14[0]).toEqual({ data: '2026-11-17', saldo: 1600, movimento: 100 });
  });

  it('traduz a semana: o que entrou, saiu e ainda vem, dia a dia', () => {
    expect(paraResumo(overview).semana.atual).toEqual({
      inicio: '2026-11-30', fim: '2026-12-06', entrou: 900, saiu: 400, sobrou: 500, aReceber: 300, aPagar: 100,
      dias: [{ data: '2026-11-30', entrou: 900, saiu: 400, aReceber: 0, aPagar: 0 }],
    });
  });
});
