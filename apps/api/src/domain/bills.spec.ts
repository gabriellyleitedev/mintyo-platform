import { describe, expect, it } from 'vitest';
import { billsBoard, chargeMessage, formatBrl, rescheduleProblem, spokenDate } from './bills.js';

describe('formatBrl e spokenDate', () => {
  it('formata em reais e a data por extenso', () => {
    expect(formatBrl(123456)).toBe('R$ 1.234,56');
    expect(spokenDate('2026-12-05')).toBe('5 de dezembro');
  });
});

describe('rescheduleProblem', () => {
  const hoje = '2026-11-30';

  it('aceita hoje ou depois, diferente do vencimento atual', () => {
    expect(rescheduleProblem('2026-11-25', '2026-11-30', hoje)).toBeNull();
    expect(rescheduleProblem('2026-12-05', '2026-12-20', hoje)).toBeNull();
  });

  it.each([
    ['2026-12-05', '2026-02-30', 'Data inválida, use AAAA-MM-DD'],
    ['2026-12-05', '2026-12-05', 'A conta já vence nesse dia'],
    ['2026-11-25', '2026-11-29', 'A nova data precisa ser hoje ou depois'],
    ['2026-12-05', '2027-12-01', 'Adie no máximo um ano para a frente'],
  ])('de %s para %s: %s', (atual, nova, erro) => {
    expect(rescheduleProblem(atual, nova, hoje)).toBe(erro);
  });
});

describe('chargeMessage', () => {
  const base = { amount: 720000, reference: 'Consultoria', businessName: 'Studio Ana' };

  it('antes do vencimento, lembra a data', () => {
    expect(chargeMessage({ ...base, dueDate: '2026-12-10', today: '2026-11-30' })).toBe(
      'Olá, tudo bem? Aqui é da Studio Ana. Passando para lembrar do pagamento de R$ 7.200,00 referente a Consultoria, com vencimento em 10 de dezembro. Se já tiver pago, por favor desconsidere. Obrigado!',
    );
  });

  it('no dia, diz que vence hoje', () => {
    expect(chargeMessage({ ...base, dueDate: '2026-11-30', today: '2026-11-30' })).toContain('vence hoje');
  });

  it('atrasada, diz quando venceu e pede para ver', () => {
    const texto = chargeMessage({ ...base, dueDate: '2026-11-25', today: '2026-11-30' });
    expect(texto).toContain('que venceu em 25 de novembro, ainda está em aberto');
  });

  it('com o nome do cliente, cumprimenta ele', () => {
    const texto = chargeMessage({ ...base, contact: 'Loja Bela Vista', dueDate: '2026-12-10', today: '2026-11-30' });
    expect(texto.startsWith('Olá, Loja Bela Vista, tudo bem? Aqui é da Studio Ana.')).toBe(true);
  });

  it('sem nome da empresa, não se apresenta', () => {
    const texto = chargeMessage({ ...base, businessName: '  ', dueDate: '2026-12-10', today: '2026-11-30' });
    expect(texto.startsWith('Olá, tudo bem? Passando')).toBe(true);
  });
});

describe('billsBoard', () => {
  const hoje = '2026-11-30';
  let n = 0;
  const conta = (type: 'INCOME' | 'EXPENSE' | 'INVESTMENT', date: string, amountCents: number, contact?: string, status: 'PENDING' | 'COMPLETED' = 'PENDING') =>
    ({ id: `t${++n}`, type, status, date, amountCents, contact });

  it('separa a receber e a pagar por vencimento, do mais antigo para o mais novo', () => {
    const quadro = billsBoard([
      conta('INCOME', '2026-12-20', 300),
      conta('INCOME', '2026-11-25', 100),
      conta('INCOME', '2026-11-30', 200),
      conta('INCOME', '2026-12-07', 400),
      conta('EXPENSE', '2026-11-20', 50),
      conta('INVESTMENT', '2026-11-20', 999),
      conta('INCOME', '2026-11-20', 999, undefined, 'COMPLETED'),
    ], hoje);

    expect(quadro.receivable.overdue).toMatchObject({ total: 100 });
    expect(quadro.receivable.dueToday).toMatchObject({ total: 200 });
    expect(quadro.receivable.next7Days).toMatchObject({ total: 400 });
    expect(quadro.receivable.later).toMatchObject({ total: 300 });
    expect(quadro.receivable.total).toBe(1000);
    expect(quadro.payable).toMatchObject({ total: 50, overdue: { total: 50 } });
  });

  it('resume cada contato sem diferenciar maiúsculas, com quem tem mais em aberto primeiro', () => {
    const { contacts } = billsBoard([
      conta('INCOME', '2026-11-10', 1000, 'Loja Bela Vista', 'COMPLETED'),
      conta('INCOME', '2026-11-25', 500, 'loja bela vista'),
      conta('INCOME', '2026-12-05', 700, 'Loja Bela Vista'),
      conta('EXPENSE', '2026-11-28', 300, 'Gráfica Sol'),
      conta('EXPENSE', '2026-10-01', 90, 'Gráfica Sol', 'COMPLETED'),
      conta('EXPENSE', '2026-11-01', 80, '   '),
    ], hoje);

    expect(contacts).toEqual([
      { name: 'Loja Bela Vista', receivable: 1200, payable: 0, overdue: 500, received: 1000, paid: 0, lastDate: '2026-11-10' },
      { name: 'Gráfica Sol', receivable: 0, payable: 300, overdue: 300, received: 0, paid: 90, lastDate: '2026-10-01' },
    ]);
  });
});
