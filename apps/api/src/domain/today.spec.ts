import { describe, expect, it } from 'vitest';
import { todayBoard, type TodayEntry } from './today.js';

const HOJE = '2026-11-30';
const SEM_APERTO = { date: HOJE, balance: 1 };
let n = 0;
const e = (dados: Partial<TodayEntry> & Pick<TodayEntry, 'type' | 'date' | 'amountCents'>): TodayEntry => ({
  id: `t${++n}`, status: 'COMPLETED', category: 'Vendas', ...dados,
});
const caixa = (valor = 1_000_000) => e({ type: 'INCOME', date: '2026-08-01', amountCents: valor });

describe('todayBoard', () => {
  it('cliente atrasado: diz quanto, o porquê e manda cobrar, com as contas para o botão', () => {
    const b = todayBoard([
      caixa(),
      e({ type: 'INCOME', status: 'PENDING', date: '2026-11-25', amountCents: 720_000, contact: 'Clínica Sorriso' }),
    ], HOJE, SEM_APERTO);

    expect(b.actions[0]).toMatchObject({
      kind: 'charge_overdue',
      title: 'Clínica Sorriso te deve R$ 7.200',
      todo: 'Cobre agora: a mensagem já está pronta, é só mandar.',
      target: 'charge',
      items: [{ name: 'Clínica Sorriso', amount: 720_000, date: '2026-11-25' }],
    });
    expect(b.actions[0].why).toContain('Venceu há 5 dias');
    expect(b.verdict).toMatchObject({ tone: 'warn', title: 'Você tem R$ 7.200 para receber atrasado' });
  });

  it('já cobrado e ainda sem pagar: sugere cobrar de novo e parcelar', () => {
    const b = todayBoard([e({ type: 'INCOME', status: 'PENDING', date: '2026-11-20', amountCents: 100_000, chargedOn: '2026-11-22' })], HOJE, SEM_APERTO);
    expect(b.actions[0].todo).toContain('proponha parcelar');
  });

  it('vai faltar dinheiro: o plano é cobrar os atrasados e adiar as maiores saídas antes do aperto', () => {
    const b = todayBoard([
      caixa(100_000),
      e({ type: 'INCOME', status: 'PENDING', date: '2026-11-28', amountCents: 50_000, contact: 'Loja Bela Vista' }),
      e({ type: 'EXPENSE', status: 'PENDING', date: '2026-12-05', amountCents: 300_000, category: 'Folha de pagamento' }),
      e({ type: 'EXPENSE', status: 'PENDING', date: '2026-12-06', amountCents: 80_000, contact: 'Gráfica Sol', category: 'Fornecedores' }),
    ], HOJE, { date: '2026-12-06', balance: -280_000 });

    const aperto = b.actions[0];
    expect(aperto).toMatchObject({ kind: 'cash_gap', tone: 'bad', title: 'Dia 6 de dezembro vai faltar R$ 2.800', amount: 280_000 });
    expect(aperto.why).toContain('principalmente Folha de pagamento e Gráfica Sol');
    expect(aperto.todo).toBe('Para não ficar no vermelho: cobrar os atrasados (R$ 500) e adiar Folha de pagamento para depois de 6 de dezembro.');
    expect(b.verdict.tone).toBe('bad');
  });

  it('contas a pagar atrasadas e as que vencem em 3 dias', () => {
    const b = todayBoard([
      caixa(),
      e({ type: 'EXPENSE', status: 'PENDING', date: '2026-11-27', amountCents: 286_500, contact: 'Gráfica Sol' }),
      e({ type: 'EXPENSE', status: 'PENDING', date: '2026-12-02', amountCents: 12_000, category: 'Internet' }),
      e({ type: 'EXPENSE', status: 'PENDING', date: '2026-12-20', amountCents: 99_000, category: 'Longe' }),
    ], HOJE, SEM_APERTO);
    expect(b.actions.map((a) => a.kind)).toEqual(['pay_overdue', 'pay_soon']);
    expect(b.actions[1]).toMatchObject({ title: '1 conta vence até 3 de dezembro', amount: 12_000 });
  });

  it('conta fixa mais cara: mostra quanto custa em um ano', () => {
    const aluguel = (date: string, amountCents: number) => e({ type: 'EXPENSE', date, amountCents, category: 'Aluguel', contact: 'Imobiliária Centro' });
    const b = todayBoard([caixa(), aluguel('2026-10-05', 650_000), aluguel('2026-11-05', 730_000)], HOJE, SEM_APERTO);
    expect(b.actions[0]).toMatchObject({ kind: 'price_up', title: 'Imobiliária Centro ficou 12% mais caro', amount: 960_000 });
    expect(b.actions[0].why).toContain('R$ 9.600 a mais em um ano');
  });

  it('gasto acima do normal no mês e juros perdidos', () => {
    const mkt = (date: string, amountCents: number, contact?: string) => e({ type: 'EXPENSE', date, amountCents, category: 'Marketing', contact });
    const b = todayBoard([
      caixa(),
      mkt('2026-08-10', 100_000), mkt('2026-08-11', 1_000), mkt('2026-09-10', 100_000), mkt('2026-09-11', 1_000), mkt('2026-10-10', 100_000), mkt('2026-10-11', 1_000),
      mkt('2026-11-10', 250_000, 'Agência X'), mkt('2026-11-11', 1_000),
      e({ type: 'EXPENSE', date: '2026-11-03', amountCents: 38_000, category: 'Juros e multas' }),
    ], HOJE, SEM_APERTO);
    const gasto = b.actions.find((a) => a.kind === 'expense_up')!;
    expect(gasto.title).toBe('Marketing: R$ 1.500 acima do normal');
    expect(gasto.why).toContain('O maior foi Agência X, R$ 2.500');
    expect(b.actions.find((a) => a.kind === 'fees')).toMatchObject({ title: 'R$ 380 perdidos em juros e tarifas' });
  });

  it('recuperado: só o que foi pago depois de cobrado, neste mês', () => {
    const b = todayBoard([
      e({ type: 'INCOME', date: '2026-11-20', amountCents: 500_000, chargedOn: '2026-11-18', completedOn: '2026-11-21' }),
      e({ type: 'INCOME', date: '2026-11-20', amountCents: 999_000, completedOn: '2026-11-21' }),
      e({ type: 'INCOME', date: '2026-10-20', amountCents: 777_000, chargedOn: '2026-10-18', completedOn: '2026-10-21' }),
      e({ type: 'INCOME', status: 'PENDING', date: '2026-12-02', amountCents: 300_000, chargedOn: '2026-11-29' }),
    ], HOJE, SEM_APERTO);
    expect(b.recovered).toEqual({ month: 500_000, count: 1, charging: 300_000 });
  });

  it('tudo em dia: diz quantos meses o caixa aguenta', () => {
    const custo = (date: string) => e({ type: 'EXPENSE', date, amountCents: 100_000, category: 'Aluguel' });
    const b = todayBoard([caixa(1_000_000), custo('2026-08-05'), custo('2026-09-05'), custo('2026-10-05')], HOJE, SEM_APERTO);
    expect(b.verdict).toEqual({ tone: 'good', title: 'Seu caixa está bem', detail: 'Ele aguenta 7 meses sem vender nada.' });
  });

  it('dois pagamentos iguais ao mesmo fornecedor em poucos dias: avisa de cobrança em dobro', () => {
    const b = todayBoard([
      caixa(),
      e({ type: 'EXPENSE', date: '2026-11-10', amountCents: 124_000, contact: 'Fornecedor Alfa' }),
      e({ type: 'EXPENSE', date: '2026-11-12', amountCents: 124_000, contact: 'Fornecedor Alfa' }),
    ], HOJE, SEM_APERTO);

    expect(b.actions.find((a) => a.kind === 'double_charge')).toMatchObject({
      title: 'Fornecedor Alfa pode ter cobrado R$ 1.240 em dobro',
      amount: 124_000,
      todo: 'Confira com o fornecedor hoje e peça o estorno do segundo pagamento.',
    });
  });

  it('mesmo valor em meses diferentes (conta fixa) ou valor pequeno não é cobrança em dobro', () => {
    const b = todayBoard([
      caixa(),
      e({ type: 'EXPENSE', date: '2026-10-05', amountCents: 124_000, contact: 'Aluguel' }),
      e({ type: 'EXPENSE', date: '2026-11-05', amountCents: 124_000, contact: 'Aluguel' }),
      e({ type: 'EXPENSE', date: '2026-11-10', amountCents: 1_500, contact: 'Café' }),
      e({ type: 'EXPENSE', date: '2026-11-11', amountCents: 1_500, contact: 'Café' }),
    ], HOJE, SEM_APERTO);

    expect(b.actions.some((a) => a.kind === 'double_charge')).toBe(false);
  });
});
