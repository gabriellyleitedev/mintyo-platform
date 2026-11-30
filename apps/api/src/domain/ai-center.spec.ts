import { describe, expect, it } from 'vitest';
import { aiCenter, type CenterEntry } from './ai-center.js';

let seq = 0;
function e(partial: Partial<CenterEntry> & Pick<CenterEntry, 'type' | 'amountCents' | 'date' | 'category'>): CenterEntry {
  seq += 1;
  return {
    id: `id-${String(seq).padStart(3, '0')}`,
    status: 'COMPLETED',
    account: 'Banco',
    paymentMethod: 'PIX',
    origin: 'MANUAL',
    createdOn: partial.date,
    ...partial,
  };
}

const HOJE = '2026-11-29';

describe('aiCenter: o que a IA fez', () => {
  const entries = [
    e({ type: 'EXPENSE', amountCents: 12000, date: '2026-11-20', category: 'Energia', origin: 'ASSISTANT' }),
    e({ type: 'INCOME', amountCents: 50000, date: '2026-11-25', category: 'Vendas', origin: 'ASSISTANT', createdOn: '2026-11-28' }),
    // Feito pela IA há mais de 30 dias: só conta no "desde sempre"
    e({ type: 'EXPENSE', amountCents: 9000, date: '2026-09-10', category: 'Energia', origin: 'ASSISTANT' }),
    e({ type: 'INCOME', amountCents: 999900, date: '2026-11-27', category: 'Vendas' }),
  ];
  const { done } = aiCenter(entries, HOJE);

  it('conta e soma só o que a IA lançou nos últimos 30 dias', () => {
    expect(done).toMatchObject({ count: 2, income: 50000, expenses: 12000, allTime: 3 });
  });

  it('os mais recentes primeiro, pela data do cadastro', () => {
    expect(done.recent.map((d) => d.category)).toEqual(['Vendas', 'Energia']);
  });
});

describe('aiCenter: sugestões', () => {
  it('sem histórico, nada a sugerir', () => {
    expect(aiCenter([], HOJE).suggestions).toEqual([]);
  });

  it('despesa que subiu: últimos 30 dias contra a média dos 3 meses antes', () => {
    const entries = [
      // R$ 300 por mês de agosto a outubro, R$ 600 em novembro
      ...['2026-08-05', '2026-09-05', '2026-10-05'].map((date) => e({ type: 'EXPENSE', amountCents: 30000, date, category: 'Frete' })),
      e({ type: 'EXPENSE', amountCents: 60000, date: '2026-11-15', category: 'Frete' }),
      // Subiu pouco: fica de fora
      ...['2026-08-05', '2026-09-05', '2026-10-05'].map((date) => e({ type: 'EXPENSE', amountCents: 10000, date, category: 'Internet' })),
      e({ type: 'EXPENSE', amountCents: 11000, date: '2026-11-15', category: 'Internet' }),
      ...Array.from({ length: 4 }, (_, i) => e({ type: 'INCOME', amountCents: 500000, date: `2026-${String(8 + i).padStart(2, '0')}-01`, category: 'Vendas' })),
    ];
    const subiu = aiCenter(entries, HOJE).suggestions.filter((s) => s.kind === 'expense-up');
    expect(subiu).toEqual([
      expect.objectContaining({ tone: 'warn', title: 'Frete subiu 100%', question: 'Por que Frete subiu tanto?' }),
    ]);
    expect(subiu[0].detail).toContain('R$ 600,00 nos últimos 30 dias, contra R$ 300,00');
  });

  it('lucro do último mês fechado contra o anterior, com o porquê', () => {
    const entries = [
      e({ type: 'INCOME', amountCents: 300000, date: '2026-09-10', category: 'Vendas' }),
      e({ type: 'EXPENSE', amountCents: 100000, date: '2026-09-12', category: 'Aluguel' }),
      e({ type: 'INCOME', amountCents: 300000, date: '2026-10-10', category: 'Vendas' }),
      e({ type: 'EXPENSE', amountCents: 180000, date: '2026-10-12', category: 'Aluguel' }),
    ];
    const lucro = aiCenter(entries, HOJE).suggestions.find((s) => s.kind === 'profit-down');
    expect(lucro).toMatchObject({ tone: 'bad', title: 'Lucro de outubro caiu R$ 800,00', question: 'Por que o lucro de outubro caiu?' });
    expect(lucro?.detail).toContain('Aluguel subiu R$ 800,00');
  });

  it('saldo que fica negativo vem antes de tudo', () => {
    const entries = [
      e({ type: 'INCOME', amountCents: 100000, date: '2026-09-10', category: 'Vendas' }),
      e({ type: 'INCOME', amountCents: 200000, date: '2026-10-10', category: 'Vendas' }),
      e({ type: 'EXPENSE', amountCents: 500000, date: '2026-12-05', category: 'Fornecedor', status: 'PENDING' }),
    ];
    const [primeira] = aiCenter(entries, HOJE).suggestions;
    expect(primeira).toMatchObject({ kind: 'cash-negative', tone: 'bad' });
  });
});

describe('aiCenter: esperando aprovação', () => {
  it('pendências atrasadas e dos próximos 7 dias, das mais antigas para as mais novas', () => {
    const entries = [
      e({ type: 'EXPENSE', amountCents: 5000, date: '2026-12-10', category: 'Longe', status: 'PENDING' }),
      e({ type: 'EXPENSE', amountCents: 8000, date: '2026-12-02', category: 'Gráfica', status: 'PENDING' }),
      e({ type: 'INCOME', amountCents: 40000, date: '2026-11-19', category: 'Cliente Ana', status: 'PENDING' }),
      e({ type: 'INVESTMENT', amountCents: 10000, date: '2026-11-29', category: 'Reserva', status: 'PENDING' }),
      e({ type: 'EXPENSE', amountCents: 7000, date: '2026-11-20', category: 'Pago', status: 'COMPLETED' }),
    ];
    expect(aiCenter(entries, HOJE).approvals.map((a) => [a.category, a.kind, a.daysLate])).toEqual([
      ['Cliente Ana', 'receive', 10],
      ['Reserva', 'invest', 0],
      ['Gráfica', 'pay', 0],
    ]);
  });
});
