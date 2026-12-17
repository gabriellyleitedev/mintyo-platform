import { describe, expect, it } from 'vitest';
import { bankName, openingEntry, planBankAccount, type PluggyTransaction } from './pluggy.js';

const tx = (over: Partial<PluggyTransaction>): PluggyTransaction => ({
  id: 'a', description: ' Mercado ', amount: -50.25, date: '2026-12-10T00:00:00.000Z', type: 'DEBIT', status: 'POSTED', currencyCode: 'BRL', operationType: 'OUTROS', ...over,
});

describe('planBankAccount', () => {
  it('usa o tipo do banco e converte reais em centavos', () => {
    const [saida, entrada] = planBankAccount([tx({}), tx({ id: 'b', amount: 1200.1, type: 'CREDIT' })]);
    expect(saida).toMatchObject({ externalId: 'pluggy:a', type: 'EXPENSE', amountCents: 5025, date: '2026-12-10', description: 'Mercado', status: 'COMPLETED', transfer: false });
    expect(entrada).toMatchObject({ type: 'INCOME', amountCents: 120010 });
  });

  it('marca o pendente, o pix e o resgate', () => {
    const [pendente, pix, resgate] = planBankAccount([
      tx({ id: 'p', status: 'PENDING' }),
      tx({ id: 'x', operationType: 'PIX' }),
      tx({ id: 'r', type: 'CREDIT', amount: 300, operationType: 'RESGATE_APLIC_FINANCEIRA' }),
    ]);
    expect(pendente.status).toBe('PENDING');
    expect(pix.paymentMethod).toBe('PIX');
    expect(resgate).toMatchObject({ type: 'INCOME', transfer: true });
  });

  it('rendimento é ganho de verdade e valor zero ou moeda estrangeira ficam de fora', () => {
    const plano = planBankAccount([
      tx({ id: 'g', type: 'CREDIT', amount: 2, operationType: 'RENDIMENTO_APLIC_FINANCEIRA' }),
      tx({ id: 'z', amount: 0 }),
      tx({ id: 'u', currencyCode: 'USD' }),
    ]);
    expect(plano).toHaveLength(1);
    expect(plano[0].transfer).toBe(false);
  });
});

describe('openingEntry', () => {
  const plano = planBankAccount([tx({ id: 'a', amount: -100 }), tx({ id: 'b', amount: 40, type: 'CREDIT', date: '2026-12-12T00:00:00.000Z' })]);

  it('completa o saldo do banco com o que veio antes dos 12 meses', () => {
    const abertura = openingEntry('conta', 500, plano)!;
    expect(abertura).toMatchObject({ externalId: 'pluggy:conta:abertura', type: 'INCOME', amountCents: 56000, date: '2026-12-09', transfer: true });
  });

  it('não cria nada quando as movimentações já fecham o saldo', () => {
    expect(openingEntry('conta', -60, plano)).toBeNull();
  });

  it('ignora o pendente na conta e aceita saldo inicial negativo', () => {
    const comPendente = [...plano, ...planBankAccount([tx({ id: 'p', amount: -999, status: 'PENDING' })])];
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
