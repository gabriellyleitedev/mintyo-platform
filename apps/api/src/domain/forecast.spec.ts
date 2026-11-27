import { describe, expect, it } from 'vitest';
import { addDays } from './dates.js';
import { forecast } from './forecast.js';
import type { CategorizedEntry } from './recurring.js';

function e(partial: Partial<CategorizedEntry> & Pick<CategorizedEntry, 'type' | 'amountCents' | 'date' | 'category'>): CategorizedEntry {
  return { status: 'COMPLETED', account: 'Banco', paymentMethod: 'PIX', ...partial };
}

const HOJE = '2026-11-26';

// Agosto a novembro: aluguel todo dia 5, um cliente fixo todo dia 10, vendas de R$ 90 por dia
// nos últimos 90 dias e material em valores soltos (não é conta fixa).
const base: CategorizedEntry[] = [
  ...['08', '09', '10', '11'].flatMap((m) => [
    e({ type: 'EXPENSE', amountCents: 100000, date: `2026-${m}-05`, category: 'Aluguel' }),
    e({ type: 'INCOME', amountCents: 50000, date: `2026-${m}-10`, category: 'Cliente fixo' }),
  ]),
  ...Array.from({ length: 90 }, (_, i) => e({ type: 'INCOME', amountCents: 9000, date: addDays('2026-08-29', i), category: 'Vendas' })),
  e({ type: 'EXPENSE', amountCents: 20000, date: '2026-09-03', category: 'Material' }),
  e({ type: 'EXPENSE', amountCents: 40000, date: '2026-10-20', category: 'Material' }),
  e({ type: 'EXPENSE', amountCents: 30000, date: '2026-11-08', category: 'Material' }),
  // confirmadas: uma atrasada e uma grande em dezembro
  e({ type: 'EXPENSE', amountCents: 5000, date: '2026-11-20', category: 'Gráfica', status: 'PENDING' }),
  e({ type: 'EXPENSE', amountCents: 200000, date: '2026-12-03', category: 'Fornecedor', status: 'PENDING' }),
];

describe('forecast', () => {
  const f = forecast(base, HOJE, 30);

  it('saldo de hoje só com o que já aconteceu', () => {
    // 810000 vendas + 200000 cliente − 400000 aluguel − 90000 material
    expect(f.balance).toBe(520000);
    expect(f.until).toBe('2026-12-26');
    expect(f.days).toHaveLength(30);
  });

  it('estimado: média do dia a dia sem as contas fixas, com a faixa de variação', () => {
    expect(f.estimate).toEqual({ incomePerDay: 9000, expensesPerDay: 1000, basedOnDays: 90 });
    // blocos de 30 dias: 8000, 7666,67 e 8333,33 por dia -> meia amplitude 333
    expect(f.days[9].high - f.days[9].balance).toBe(3330);
  });

  it('confirmado e provável separados; atrasada entra amanhã', () => {
    expect(f.items.map((i) => [i.date, i.category, i.certainty, i.overdue])).toEqual([
      ['2026-11-20', 'Gráfica', 'confirmed', true],
      ['2026-12-03', 'Fornecedor', 'confirmed', false],
      ['2026-12-05', 'Aluguel', 'probable', false],
      ['2026-12-10', 'Cliente fixo', 'probable', false],
    ]);
    expect(f.days[0]).toMatchObject({ date: '2026-11-27', balance: 520000 - 5000 + 8000 });
    expect(f.income).toEqual({ confirmed: 0, probable: 50000, estimated: 270000, total: 320000 });
    expect(f.expenses).toEqual({ confirmed: 205000, probable: 100000, estimated: 30000, total: 335000 });
    expect(f.endBalance).toBe(520000 + 30 * 8000 - 5000 - 200000 - 100000 + 50000);
    expect(f.confidence).toBe(54);
  });

  it('6 meses: as fixas se repetem em cada mês ainda não lançado', () => {
    const longo = forecast(base, HOJE, 180);
    expect(longo.items.filter((i) => i.category === 'Aluguel').map((i) => i.date)).toEqual([
      '2026-12-05', '2027-01-05', '2027-02-05', '2027-03-05', '2027-04-05', '2027-05-05',
    ]);
    const lancado = [...base, e({ type: 'EXPENSE', amountCents: 100000, date: '2026-12-05', category: 'Aluguel', status: 'PENDING' })];
    const comDezembro = forecast(lancado, HOJE, 60).items.filter((i) => i.category === 'Aluguel');
    expect(comDezembro.map((i) => [i.date, i.certainty])).toEqual([
      ['2026-12-05', 'confirmed'],
      ['2027-01-05', 'probable'],
    ]);
  });

  it('menor saldo e o dia dele', () => {
    expect(f.lowest).toEqual({ date: '2026-12-05', balance: 520000 - 5000 + 9 * 8000 - 200000 - 100000 });
  });

  it('avisos: atrasadas e saldo negativo com a saída candidata a mudar de data', () => {
    expect(f.alerts.map((a) => a.kind)).toEqual(['overdue']);
    expect(f.alerts[0].title).toBe('1 pendência atrasada');

    const apertado = forecast([...base, e({ type: 'EXPENSE', amountCents: 700000, date: '2026-12-20', category: 'Máquina', status: 'PENDING' })], HOJE, 30);
    const negativo = apertado.alerts.find((a) => a.kind === 'negative')!;
    expect(negativo).toMatchObject({ date: '2026-12-20', title: 'Saldo fica negativo em 20 dez' });
    expect(negativo.detail).toContain('Máquina');
  });

  it('limite do MEI: avisa o dia em que estoura no ano', () => {
    const mei = forecast(base, HOJE, 90, { meiLimit: 1_200_000 }).alerts.find((a) => a.kind === 'mei')!;
    expect(mei).toMatchObject({ date: '2026-12-12', title: 'Limite do MEI estoura em dezembro' });
    expect(forecast(base, HOJE, 30, { meiLimit: 900_000 }).alerts.find((a) => a.kind === 'mei')?.title).toBe('Limite do MEI já passou');
  });

  it('placar: o que a previsão teria dito no começo de outubro contra o que aconteceu', () => {
    expect(f.accuracy).toEqual({ month: '2026-10', predicted: 96255, actual: 189000, percent: 72 });
  });

  it('sem histórico suficiente: só confirmado, sem estimado nem placar', () => {
    const novo = forecast([e({ type: 'INCOME', amountCents: 10000, date: '2026-11-20', category: 'Vendas' })], HOJE, 30);
    expect(novo.estimate).toBeNull();
    expect(novo.accuracy).toBeNull();
    expect(novo.endBalance).toBe(10000);
    expect(novo.history.at(-1)).toEqual({ date: HOJE, balance: 10000 });
  });
});
