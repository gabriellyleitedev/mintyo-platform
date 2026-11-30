import { describe, expect, it } from 'vitest';
import {
  balanceAt,
  balanceSeries,
  pendingByUrgency,
  periodTotals,
  projectedBalance,
  weekSummary,
  type LedgerEntry,
} from './overview.js';
import { startOfMonth } from './dates.js';

// Mesmos casos e resultados de apps/web/src/domain/resumo.test.ts.
function entry(partial: Partial<LedgerEntry> & Pick<LedgerEntry, 'type' | 'amountCents' | 'date'>): LedgerEntry {
  return { status: 'COMPLETED', ...partial };
}

const TODAY = '2026-11-17';

const base: LedgerEntry[] = [
  entry({ type: 'INCOME', amountCents: 100000, date: '2026-10-30' }),
  entry({ type: 'INCOME', amountCents: 50050, date: '2026-11-05' }),
  entry({ type: 'EXPENSE', amountCents: 20025, date: '2026-11-10' }),
  entry({ type: 'INVESTMENT', amountCents: 30000, date: '2026-11-12' }),
  entry({ type: 'EXPENSE', amountCents: 99900, date: '2026-11-15', status: 'PENDING' }),
  entry({ type: 'INVESTMENT', amountCents: 5000, date: '2026-11-20', status: 'PENDING' }),
];

describe('balanceAt', () => {
  it('soma só o realizado até a data, investimento saindo do caixa', () => {
    expect(balanceAt(base, TODAY)).toBe(100025);
  });

  it('ignora lançamentos depois da data', () => {
    expect(balanceAt(base, '2026-10-31')).toBe(100000);
  });

  it('é zero sem lançamentos', () => {
    expect(balanceAt([], TODAY)).toBe(0);
  });
});

describe('periodTotals', () => {
  it('separa entradas, saídas e investimentos; resultado não desconta investimento', () => {
    expect(periodTotals(base, startOfMonth(TODAY), TODAY)).toEqual({
      income: 50050,
      expenses: 20025,
      investments: 30000,
      result: 30025,
    });
  });
});

describe('balanceSeries', () => {
  it('parte do saldo anterior ao período e acumula dia a dia', () => {
    const series = balanceSeries(base, TODAY, 8);
    expect(series).toHaveLength(8);
    expect(series[0]).toEqual({ date: '2026-11-10', balance: 130025, movement: -20025 });
    expect(series[2]).toEqual({ date: '2026-11-12', balance: 100025, movement: -30000 });
    expect(series.at(-1)).toEqual({ date: TODAY, balance: 100025, movement: 0 });
  });
});

describe('projectedBalance', () => {
  it('soma ao saldo as pendências até o limite, inclusive atrasadas', () => {
    expect(projectedBalance(base, TODAY, 7)).toBe(-4875);
    expect(projectedBalance(base, TODAY, 2)).toBe(100025 - 99900);
  });
});

describe('pendingByUrgency', () => {
  it('classifica por urgência, ordena por data e soma os valores', () => {
    const list = [
      entry({ type: 'EXPENSE', amountCents: 5000, date: TODAY, status: 'PENDING' }),
      entry({ type: 'EXPENSE', amountCents: 10000, date: '2026-11-10', status: 'PENDING' }),
      entry({ type: 'EXPENSE', amountCents: 2000, date: '2026-11-09', status: 'PENDING' }),
      entry({ type: 'INCOME', amountCents: 7000, date: '2026-11-24', status: 'PENDING' }),
      entry({ type: 'EXPENSE', amountCents: 1000, date: '2026-11-25', status: 'PENDING' }),
      entry({ type: 'EXPENSE', amountCents: 99900, date: '2026-11-10' }),
    ];
    const p = pendingByUrgency(list, TODAY);
    expect(p.overdue.items.map((e) => e.date)).toEqual(['2026-11-09', '2026-11-10']);
    expect(p.overdue.total).toBe(12000);
    expect(p.dueToday.total).toBe(5000);
    expect(p.next7Days.items).toHaveLength(1);
    expect(p.next7Days.total).toBe(7000);
  });
});

describe('weekSummary', () => {
  // 17/11/2026 é uma terça: a semana vai de segunda 16 a domingo 22
  const semana = [
    entry({ type: 'INCOME', amountCents: 50000, date: '2026-11-16' }),
    entry({ type: 'EXPENSE', amountCents: 20000, date: '2026-11-16' }),
    entry({ type: 'EXPENSE', amountCents: 5000, date: '2026-11-17' }),
    entry({ type: 'INVESTMENT', amountCents: 99999, date: '2026-11-17' }),
    entry({ type: 'INCOME', amountCents: 30000, date: '2026-11-20', status: 'PENDING' }),
    entry({ type: 'EXPENSE', amountCents: 12000, date: '2026-11-21', status: 'PENDING' }),
    entry({ type: 'INCOME', amountCents: 77777, date: '2026-11-15' }), // domingo da semana anterior
    entry({ type: 'EXPENSE', amountCents: 77777, date: '2026-11-23' }), // segunda da próxima
  ];

  it('vai de segunda a domingo, seja qual for o dia pedido', () => {
    for (const dia of ['2026-11-16', '2026-11-17', '2026-11-22']) {
      const s = weekSummary(semana, dia);
      expect([s.start, s.end]).toEqual(['2026-11-16', '2026-11-22']);
      expect(s.days.map((d) => d.date)).toHaveLength(7);
    }
  });

  it('separa o que aconteceu do que está previsto, sem contar investimento', () => {
    const s = weekSummary(semana, TODAY);
    expect(s).toMatchObject({ income: 50000, expenses: 25000, result: 25000, plannedIncome: 30000, plannedExpenses: 12000 });
    expect(s.days[0]).toEqual({ date: '2026-11-16', income: 50000, expenses: 20000, plannedIncome: 0, plannedExpenses: 0 });
    expect(s.days[4]).toMatchObject({ date: '2026-11-20', plannedIncome: 30000 });
  });

  it('semana sem nada fica zerada', () => {
    expect(weekSummary([], TODAY)).toMatchObject({ income: 0, expenses: 0, result: 0, plannedIncome: 0, plannedExpenses: 0 });
  });
});
