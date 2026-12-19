import { describe, expect, it } from 'vitest';
import { billsNotice, movementNotices } from './avisos.js';
import type { PlannedEntry } from './pluggy.js';

const entry = (over: Partial<PlannedEntry> = {}): PlannedEntry => ({
  externalId: 'pluggy:1', date: '2026-12-18', type: 'EXPENSE', category: 'Mercado', status: 'COMPLETED',
  amountCents: 3050, description: 'Mercado Central', paymentMethod: 'PIX', transfer: false, ...over,
});

describe('avisos', () => {
  it('avisa cada movimento, sem transferências nem pendentes', () => {
    const notices = movementNotices([entry(), entry({ transfer: true }), entry({ status: 'PENDING' })], true);
    expect(notices).toEqual([{ title: 'Compra nova', body: 'R$\u00a030,50 · Mercado Central' }]);
  });

  it('junta quando chegam muitos de uma vez', () => {
    expect(movementNotices(Array.from({ length: 8 }, () => entry()), false)).toHaveLength(1);
  });

  it('resume as contas de hoje e atrasadas, e fica quieta sem nenhuma', () => {
    const bills = [{ date: '2026-12-18', amountCents: 1000 }, { date: '2026-12-10', amountCents: 500 }, { date: '2026-12-30', amountCents: 900 }];
    expect(billsNotice(bills, '2026-12-18')?.body).toBe('1 para hoje e 1 em atraso: R$\u00a015,00');
    expect(billsNotice(bills.slice(2), '2026-12-18')).toBeNull();
  });
});
