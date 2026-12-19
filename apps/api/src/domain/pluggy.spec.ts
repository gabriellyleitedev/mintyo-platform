import { describe, expect, it } from 'vitest';
import { bankName, openingEntry, planAccount, type PluggyTransaction, nextDueDate } from './pluggy.js';

const TODAY = '2026-12-17';
const plan = (list: readonly PluggyTransaction[]) => planAccount(list, TODAY);

const tx = (over: Partial<PluggyTransaction>): PluggyTransaction => ({
  id: 'a', description: ' Mercado ', amount: -50.25, date: '2026-12-10T00:00:00.000Z', type: 'DEBIT', status: 'POSTED', currencyCode: 'BRL', operationType: 'OUTROS', ...over,
});

describe('planAccount', () => {
  it('usa o tipo do banco e converte reais em centavos', () => {
    const [saida, entrada] = plan([tx({}), tx({ id: 'b', amount: 1200.1, type: 'CREDIT' })]);
    expect(saida).toMatchObject({ externalId: 'pluggy:a', type: 'EXPENSE', amountCents: 5025, date: '2026-12-10', description: 'Mercado', status: 'COMPLETED', transfer: false });
    expect(entrada).toMatchObject({ type: 'INCOME', amountCents: 120010 });
  });

  it('marca o pendente, o pix e o resgate', () => {
    const [pendente, pix, resgate] = plan([
      tx({ id: 'p', status: 'PENDING' }),
      tx({ id: 'x', operationType: 'PIX' }),
      tx({ id: 'r', type: 'CREDIT', amount: 300, operationType: 'RESGATE_APLIC_FINANCEIRA' }),
    ]);
    expect(pendente.status).toBe('PENDING');
    expect(pix.paymentMethod).toBe('PIX');
    expect(resgate).toMatchObject({ type: 'INCOME', transfer: true });
  });

  it('rendimento é ganho de verdade e valor zero ou moeda estrangeira ficam de fora', () => {
    const plano = plan([
      tx({ id: 'g', type: 'CREDIT', amount: 2, operationType: 'RENDIMENTO_APLIC_FINANCEIRA' }),
      tx({ id: 'z', amount: 0 }),
      tx({ id: 'u', currencyCode: 'USD' }),
    ]);
    expect(plano).toHaveLength(1);
    expect(plano[0].transfer).toBe(false);
  });
});

describe('categorias e transferências', () => {
  const [mercado, desconhecida, entreContas, fatura, aplicacao, resgate, rendimento] = plan([
    tx({ id: '1', category: 'Groceries' }),
    tx({ id: '2', category: 'Algo Novo' }),
    tx({ id: '3', category: 'Same person transfer' }),
    tx({ id: '4', category: 'Transfers', description: 'Pagamento da fatura' }),
    tx({ id: '5', category: 'Investments' }),
    tx({ id: '6', category: 'Investments', type: 'CREDIT', amount: 80 }),
    tx({ id: '7', category: 'Proceeds interests and dividends', type: 'CREDIT', amount: 1 }),
  ]);

  it('traduz a categoria e cai em Outros quando não conhece', () => {
    expect(mercado.category).toBe('Mercado');
    expect(desconhecida.category).toBe('Outros');
    expect(rendimento).toMatchObject({ category: 'Rendimentos', type: 'INCOME', transfer: false });
  });

  it('dinheiro entre contas da própria pessoa e fatura paga não contam como gasto', () => {
    expect(entreContas).toMatchObject({ category: 'Transferências', transfer: true });
    expect(fatura).toMatchObject({ category: 'Fatura do cartão', type: 'EXPENSE', transfer: true });
  });

  it('aplicar é investimento e o que volta dela é transferência', () => {
    expect(aplicacao).toMatchObject({ type: 'INVESTMENT', category: 'Investimentos', transfer: false });
    expect(resgate).toMatchObject({ type: 'INCOME', transfer: true });
  });
});

describe('cartão de crédito', () => {
  const compra = (over: Partial<PluggyTransaction>) => tx({ type: 'DEBIT', amount: 120, category: 'Shopping', operationType: 'CARTAO', ...over });
  const [parcela, futura, fatura, dolar, estorno] = plan([
    compra({ id: 'p1', creditCardMetadata: { installmentNumber: 1, totalInstallments: 3 } }),
    compra({ id: 'p2', date: '2027-01-10T00:00:00.000Z', creditCardMetadata: { installmentNumber: 2, totalInstallments: 3 } }),
    tx({ id: 'f', type: 'CREDIT', amount: -300, category: 'Credit card payment', operationType: 'PAGAMENTO_FATURA', description: 'Pagamento da fatura' }),
    compra({ id: 'd', amount: 10, currencyCode: 'USD', amountInAccountCurrency: 52.5 }),
    tx({ id: 'e', type: 'CREDIT', amount: -15, category: 'Shopping', description: 'Estorno' }),
  ]);

  it('a compra é gasto, com o número da parcela na descrição', () => {
    expect(parcela).toMatchObject({ type: 'EXPENSE', amountCents: 12000, category: 'Compras', status: 'COMPLETED', description: 'Mercado (1/3)', transfer: false });
  });

  it('parcela de data futura fica a pagar', () => {
    expect(futura).toMatchObject({ status: 'PENDING', description: 'Mercado (2/3)' });
  });

  it('o pagamento da fatura entra no cartão como transferência, para não contar em dobro', () => {
    expect(fatura).toMatchObject({ type: 'INCOME', amountCents: 30000, category: 'Fatura do cartão', transfer: true });
  });

  it('compra em dólar vale o que foi cobrado em reais', () => {
    expect(dolar.amountCents).toBe(5250);
  });

  it('estorno é entrada de verdade', () => {
    expect(estorno).toMatchObject({ type: 'INCOME', amountCents: 1500, transfer: false });
  });
});

describe('openingEntry', () => {
  const plano = plan([tx({ id: 'a', amount: -100 }), tx({ id: 'b', amount: 40, type: 'CREDIT', date: '2026-12-12T00:00:00.000Z' })]);

  it('completa o saldo do banco com o que veio antes dos 12 meses', () => {
    const abertura = openingEntry('conta', 500, plano)!;
    expect(abertura).toMatchObject({ externalId: 'pluggy:conta:abertura', type: 'INCOME', amountCents: 56000, date: '2026-12-09', transfer: true });
  });

  it('não cria nada quando as movimentações já fecham o saldo', () => {
    expect(openingEntry('conta', -60, plano)).toBeNull();
  });

  it('ignora o pendente na conta e aceita saldo inicial negativo', () => {
    const comPendente = [...plano, ...plan([tx({ id: 'p', amount: -999, status: 'PENDING' })])];
    expect(openingEntry('conta', -70, comPendente)).toMatchObject({ type: 'EXPENSE', amountCents: 1000 });
  });
});

describe('bankName', () => {
  it('chama o banco pelo nome que a pessoa conhece', () => {
    expect(bankName('itau')).toBe('Itaú');
    expect(bankName('Nu Pagamentos S.A. - Instituição de Pagamento')).toBe('Nubank');
    expect(bankName('Banco Qualquer')).toBe('Banco Qualquer');
  });
});

describe('nextDueDate', () => {
  it('leva o vencimento passado para o próximo mês e respeita o fim do mês', () => {
    expect(nextDueDate('2026-12-11', '2026-12-18')).toBe('2027-01-11');
    expect(nextDueDate('2027-01-31', '2027-02-01')).toBe('2027-02-28');
    expect(nextDueDate('2026-12-20', '2026-12-18')).toBe('2026-12-20');
  });
});
