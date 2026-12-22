import { describe, expect, it } from 'vitest';
import { isIsoMonth, lastDayOf, monthResult, percentChange, shiftMonth, type ResultEntry } from './result.js';

function entry(partial: Partial<ResultEntry> & Pick<ResultEntry, 'type' | 'amountCents' | 'date' | 'category'>): ResultEntry {
  return { status: 'COMPLETED', paymentMethod: 'PIX', ...partial };
}

const entries: ResultEntry[] = [
  entry({ type: 'INCOME', amountCents: 400000, date: '2026-10-10', category: 'Vendas' }),
  entry({ type: 'EXPENSE', amountCents: 100000, date: '2026-10-05', category: 'Aluguel' }),
  entry({ type: 'INCOME', amountCents: 300000, date: '2026-11-01', category: 'Vendas' }),
  entry({ type: 'INCOME', amountCents: 200000, date: '2026-11-30', category: 'Vendas' }),
  entry({ type: 'INCOME', amountCents: 100000, date: '2026-11-15', category: 'Serviços' }),
  entry({ type: 'EXPENSE', amountCents: 100000, date: '2026-11-05', category: 'Aluguel' }),
  entry({ type: 'EXPENSE', amountCents: 50000, date: '2026-11-08', category: 'Fornecedor' }),
  entry({ type: 'INVESTMENT', amountCents: 20000, date: '2026-11-12', category: 'Reserva' }),
  entry({ type: 'INCOME', amountCents: 999900, date: '2026-11-20', category: 'Vendas', status: 'PENDING' }),
  entry({ type: 'EXPENSE', amountCents: 999900, date: '2026-11-21', category: 'Aluguel', status: 'PENDING' }),
  entry({ type: 'INCOME', amountCents: 999900, date: '2026-12-01', category: 'Vendas' }),
];

describe('monthResult', () => {
  const nov = monthResult(entries, '2026-11');

  it('soma receitas e despesas pagas do mês, por categoria, da maior para a menor', () => {
    expect(nov.income).toEqual({
      total: 600000,
      byCategory: [
        { category: 'Vendas', amount: 500000 },
        { category: 'Serviços', amount: 100000 },
      ],
    });
    expect(nov.expenses).toEqual({
      total: 150000,
      byCategory: [
        { category: 'Aluguel', amount: 100000 },
        { category: 'Fornecedor', amount: 50000 },
      ],
    });
  });

  it('investimento fica fora do lucro', () => {
    expect(nov.investments).toBe(20000);
    expect(nov.result).toBe(450000);
    expect(nov.marginPercent).toBe(75);
  });

  it('compara com o mês anterior', () => {
    expect(nov.previous).toEqual({ month: '2026-10', income: 400000, expenses: 100000, result: 300000 });
    expect(nov.change).toEqual({ income: 50, expenses: 50 });
  });

  it('mês sem nada: zeros, sem margem e sem variação', () => {
    const vazio = monthResult(entries, '2026-08');
    expect(vazio.income).toEqual({ total: 0, byCategory: [] });
    expect(vazio.result).toBe(0);
    expect(vazio.marginPercent).toBeNull();
    expect(vazio.change).toEqual({ income: null, expenses: null });
  });

  it('prejuízo dá margem negativa', () => {
    const r = monthResult(
      [
        entry({ type: 'INCOME', amountCents: 10000, date: '2026-11-01', category: 'Vendas' }),
        entry({ type: 'EXPENSE', amountCents: 15000, date: '2026-11-02', category: 'Aluguel' }),
      ],
      '2026-11',
    );
    expect(r.result).toBe(-5000);
    expect(r.marginPercent).toBe(-50);
  });

  it('empate de valor: categorias em ordem alfabética', () => {
    const r = monthResult(
      [
        entry({ type: 'EXPENSE', amountCents: 100, date: '2026-11-01', category: 'Transporte' }),
        entry({ type: 'EXPENSE', amountCents: 100, date: '2026-11-01', category: 'Água' }),
      ],
      '2026-11',
    );
    expect(r.expenses.byCategory.map((l) => l.category)).toEqual(['Água', 'Transporte']);
  });
});

describe('dia da semana, mapa de calor e frases', () => {
  const nov = monthResult(entries, '2026-11');

  it('soma as entradas pagas por dia da semana', () => {
    expect(nov.byWeekday[0]).toEqual({ weekday: 0, income: 400000, count: 2 });
    expect(nov.byWeekday[1]).toEqual({ weekday: 1, income: 200000, count: 1 });
    expect(nov.byWeekday.slice(2).every((d) => d.income === 0)).toBe(true);
  });

  it('mapa de calor por forma de pagamento e semana do mês', () => {
    const r = monthResult(
      [
        entry({ type: 'INCOME', amountCents: 100, date: '2026-11-01', category: 'Vendas' }),
        entry({ type: 'INCOME', amountCents: 200, date: '2026-11-08', category: 'Vendas', paymentMethod: 'CREDIT' }),
        entry({ type: 'INCOME', amountCents: 300, date: '2026-11-30', category: 'Vendas' }),
        entry({ type: 'EXPENSE', amountCents: 999, date: '2026-11-02', category: 'Aluguel' }),
      ],
      '2026-11',
    );
    expect(r.paymentHeatmap.map((h) => h.method)).toEqual(['PIX', 'DEBIT', 'CREDIT', 'CASH']);
    expect(r.paymentHeatmap[0]).toEqual({ method: 'PIX', weeks: [100, 0, 0, 0, 300], total: 400 });
    expect(r.paymentHeatmap[2].weeks).toEqual([0, 200, 0, 0, 0]);
  });

  it('explica a subida do lucro, a maior despesa e o melhor dia', () => {
    expect(nov.insights).toEqual([
      { tone: 'good', kind: 'change', title: 'Lucro subiu R$ 1.500,00', detail: 'Em relação a outubro. Vendas trouxe R$ 1.000,00 a mais.' },
      { tone: 'neutral', kind: 'biggest-expense', title: 'Aluguel leva 17% do que entra', detail: 'É a sua maior despesa: R$ 1.000,00 de tudo o que entrou.' },
      { tone: 'neutral', kind: 'best-day', title: 'Domingo vende mais', detail: 'R$ 4.000,00 em entradas nesse dia da semana.' },
    ]);
  });

  it('explica a queda e o quanto faltou para empatar', () => {
    const r = monthResult(
      [
        entry({ type: 'INCOME', amountCents: 50000, date: '2026-10-01', category: 'Vendas' }),
        entry({ type: 'INCOME', amountCents: 10000, date: '2026-11-02', category: 'Vendas' }),
        entry({ type: 'EXPENSE', amountCents: 30000, date: '2026-11-03', category: 'Aluguel' }),
      ],
      '2026-11',
    );
    expect(r.insights[0]).toEqual({
      tone: 'bad',
      kind: 'change',
      title: 'Lucro caiu R$ 700,00',
      detail: 'Em relação a outubro. Vendas entrou R$ 400,00 a menos.',
    });
    expect(r.insights.at(-1)).toMatchObject({ kind: 'break-even', title: 'Faltaram R$ 200,00' });
  });

  it('mês vazio não tem frases', () => {
    expect(monthResult(entries, '2026-08').insights).toEqual([]);
  });
});

describe('meses', () => {
  it('shiftMonth vira o ano', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-11', 0)).toBe('2026-11');
  });

  it('lastDayOf conhece fevereiro bissexto', () => {
    expect(lastDayOf('2028-02')).toBe('2028-02-29');
    expect(lastDayOf('2026-02')).toBe('2026-02-28');
    expect(lastDayOf('2026-11')).toBe('2026-11-30');
  });

  it('isIsoMonth recusa formato e mês inválidos', () => {
    expect(isIsoMonth('2026-11')).toBe(true);
    expect(isIsoMonth('2026-13')).toBe(false);
    expect(isIsoMonth('2026-1')).toBe(false);
    expect(isIsoMonth('1800-01')).toBe(false);
  });

  it('no mês em andamento, compara com o anterior só até o mesmo dia', () => {
    const emAndamento = monthResult(entries, '2026-11', '2026-11-07');
    expect(emAndamento.previous).toMatchObject({ income: 0, expenses: 100000 });
    expect(monthResult(entries, '2026-11', '2026-11-30').previous.income).toBe(400000);
  });

  it('percentChange usa o valor absoluto do anterior', () => {
    expect(percentChange(0, 100)).toBeNull();
    expect(percentChange(200, 100)).toBe(-50);
    expect(percentChange(-100, 100)).toBe(200);
  });
});
