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
  meiLimit: { revenue: 0, limit: 8_100_000, percent: 0, remaining: 8_100_000 },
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

  it('os gráficos de 7 e 14 dias são o final da série de 30', () => {
    const r = paraResumo(overview);
    expect(r.serie30).toHaveLength(30);
    expect(r.serie7.map((p) => p.data)).toEqual(serie.slice(-7).map((p) => p.date));
    expect(r.serie14[0]).toEqual({ data: '2026-11-17', saldo: 1600, movimento: 100 });
  });
});
