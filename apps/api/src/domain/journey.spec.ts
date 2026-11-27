import { describe, expect, it } from 'vitest';
import { journey, type JourneyEntry } from './journey.js';

function e(partial: Partial<JourneyEntry> & Pick<JourneyEntry, 'type' | 'amountCents' | 'date'>): JourneyEntry {
  return { status: 'COMPLETED', category: partial.type === 'INCOME' ? 'Vendas' : 'Fornecedor', account: 'Banco', paymentMethod: 'PIX', ...partial };
}

const HOJE = '2026-11-26';

// Agosto a novembro: aluguel todo dia 5, internet todo dia 10, vendas crescendo
const entries: JourneyEntry[] = [
  e({ type: 'INCOME', amountCents: 50000, date: '2026-08-03' }),
  e({ type: 'EXPENSE', amountCents: 100000, date: '2026-08-05', category: 'Aluguel' }),
  e({ type: 'INCOME', amountCents: 300000, date: '2026-08-20' }),
  e({ type: 'EXPENSE', amountCents: 10000, date: '2026-08-10', category: 'Internet' }),

  e({ type: 'INCOME', amountCents: 400000, date: '2026-09-15' }),
  e({ type: 'EXPENSE', amountCents: 100000, date: '2026-09-05', category: 'Aluguel' }),
  e({ type: 'EXPENSE', amountCents: 10000, date: '2026-09-11', category: 'Internet' }),
  e({ type: 'EXPENSE', amountCents: 30000, date: '2026-09-18' }),

  e({ type: 'INCOME', amountCents: 500000, date: '2026-10-15' }),
  e({ type: 'EXPENSE', amountCents: 100000, date: '2026-10-05', category: 'Aluguel' }),
  e({ type: 'EXPENSE', amountCents: 10500, date: '2026-10-09', category: 'Internet' }),
  e({ type: 'EXPENSE', amountCents: 90000, date: '2026-10-18' }),
  e({ type: 'INVESTMENT', amountCents: 20000, date: '2026-10-20', category: 'Reserva' }),

  e({ type: 'INCOME', amountCents: 200000, date: '2026-11-15' }),
  e({ type: 'EXPENSE', amountCents: 100000, date: '2026-11-05', category: 'Aluguel' }),
  e({ type: 'EXPENSE', amountCents: 10500, date: '2026-11-10', category: 'Internet' }),
  // pendente e futuro: não mexem no saldo
  e({ type: 'EXPENSE', amountCents: 77700, date: '2026-11-20', status: 'PENDING' }),
  e({ type: 'INCOME', amountCents: 999900, date: '2026-12-01' }),
];

describe('journey', () => {
  const j = journey(entries, HOJE)!;

  it('sem lançamentos até hoje: null', () => {
    expect(journey([], HOJE)).toBeNull();
    expect(journey([e({ type: 'INCOME', amountCents: 1, date: '2026-12-01' })], HOJE)).toBeNull();
  });

  it('do primeiro dia até hoje', () => {
    expect(j).toMatchObject({ start: '2026-08-03', days: 116, startBalance: 50000, balance: 869000, growth: 819000 });
    expect(j.growthPercent).toBeCloseTo(1638, 0);
  });

  it('mês a mês, com saldo no fim de cada um e só o pago (investimento sai do saldo, não do resultado)', () => {
    expect(j.months.map((m) => [m.month, m.result, m.endBalance, m.closed])).toEqual([
      ['2026-08', 240000, 240000, true],
      ['2026-09', 260000, 500000, true],
      ['2026-10', 299500, 779500, true],
      ['2026-11', 89500, 869000, false],
    ]);
    expect(j.months[2].investments).toBe(20000);
    expect(j.months[3].count).toBe(4);
  });

  it('o que mexeu: categorias que mais mudaram o resultado contra o mês anterior', () => {
    expect(j.months[3].drivers).toEqual([
      { category: 'Vendas', kind: 'income', effect: -300000, now: 200000, before: 500000 },
      { category: 'Fornecedor', kind: 'expense', effect: 90000, now: 0, before: 90000 },
    ]);
    expect(j.months[2].drivers.map((d) => [d.category, d.effect])).toEqual([
      ['Vendas', 100000],
      ['Fornecedor', -60000],
      ['Internet', -500],
    ]);
  });

  it('reserva: custo médio dos 3 últimos meses fechados', () => {
    // (110000 + 140000 + 200500) / 3 = 150166,67
    expect(j.reserve.monthlyCost).toBe(150167);
    expect(j.reserve.monthsCovered).toBeCloseTo(5.79, 2);
    expect(j.reserve.next).toEqual({ months: 6, missing: 6 * 150167 - 869000 });
    expect(j.milestones.map((m) => [m.kind, m.reached, m.target])).toEqual([
      ['start', '2026-08', null],
      ['first-positive', '2026-08', null],
      ['reserve-1', '2026-08', 150167],
      ['reserve-3', '2026-09', 450501],
      ['reserve-6', null, 901002],
    ]);
  });

  it('projeção: saldo de hoje + média dos 3 últimos resultados', () => {
    expect(j.projection?.monthlyResult).toBe(266500);
    expect(j.projection?.points[0]).toEqual({ month: '2026-12', balance: 869000 + 266500 });
    expect(j.projection?.points).toHaveLength(6);
  });

  it('contas que se repetem: uma por mês, valor e dia parecidos, próxima no mesmo dia', () => {
    expect(j.recurring).toEqual([
      { category: 'Aluguel', account: 'Banco', paymentMethod: 'PIX', amount: 100000, date: '2026-12-05', months: 4 },
      { category: 'Internet', account: 'Banco', paymentMethod: 'PIX', amount: 10500, date: '2026-12-10', months: 4 },
    ]);
  });

  it('não sugere a que já foi lançada no mês que vem nem a que parou', () => {
    const comDezembro = [...entries, e({ type: 'EXPENSE', amountCents: 100000, date: '2026-12-05', category: 'Aluguel', status: 'PENDING' })];
    expect(journey(comDezembro, HOJE)!.recurring.map((r) => r.category)).toEqual(['Internet']);
    const semNovembro = entries.filter((x) => !(x.category === 'Internet' && x.date >= '2026-10-01'));
    expect(journey(semNovembro, HOJE)!.recurring.map((r) => r.category)).toEqual(['Aluguel']);
  });

  it('conquistas', () => {
    expect(j.achievements).toEqual({
      closedMonths: 3,
      bestMonth: { month: '2026-10', result: 299500 },
      worstMonth: { month: '2026-08', result: 240000 },
      averageResult: 266500,
      streak: 3,
      recordStreak: 3,
      weeksWithEntries: 12,
      totalWeeks: 17,
    });
  });

  it('dia 31 vira o último dia do mês seguinte', () => {
    const fim = ['2026-08-31', '2026-09-30', '2026-10-31'].map((date) => e({ type: 'EXPENSE', amountCents: 5000, date, category: 'Contador' }));
    expect(journey(fim, '2026-10-31')!.recurring[0].date).toBe('2026-11-30');
  });
});
