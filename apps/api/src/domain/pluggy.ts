import { addDays, type IsoDate } from './dates.js';
import type { Cents } from './money.js';

export interface PluggyTransaction {
  id: string;
  description: string;
  amount: number;
  date: string;
  type: 'CREDIT' | 'DEBIT';
  status: 'POSTED' | 'PENDING';
  currencyCode: string;
  operationType?: string | null;
}

export interface PlannedEntry {
  externalId: string;
  date: IsoDate;
  type: 'INCOME' | 'EXPENSE';
  status: 'COMPLETED' | 'PENDING';
  amountCents: Cents;
  description: string;
  paymentMethod: 'PIX' | 'DEBIT' | 'CREDIT';
  transfer: boolean;
}

const toCents = (reais: number): Cents => Math.round(Math.abs(reais) * 100);

/** Dinheiro que o próprio banco devolve da aplicação: volta para a conta sem ser ganho */
const isTransfer = (t: PluggyTransaction) => t.operationType === 'RESGATE_APLIC_FINANCEIRA';

const paymentMethodOf = (t: PluggyTransaction): PlannedEntry['paymentMethod'] => (t.operationType === 'PIX' ? 'PIX' : 'DEBIT');

export const externalIdOf = (transactionId: string) => `pluggy:${transactionId}`;
export const openingIdOf = (accountId: string) => `pluggy:${accountId}:abertura`;

/** O tipo vem do banco (DEBIT/CREDIT); o sinal do valor muda entre conta e cartão */
export function planBankAccount(transactions: readonly PluggyTransaction[]): PlannedEntry[] {
  return transactions
    .filter((t) => t.currencyCode === 'BRL' && toCents(t.amount) > 0)
    .map((t) => ({
      externalId: externalIdOf(t.id),
      date: t.date.slice(0, 10),
      type: t.type === 'CREDIT' ? 'INCOME' : 'EXPENSE',
      status: t.status === 'PENDING' ? 'PENDING' : 'COMPLETED',
      amountCents: toCents(t.amount),
      description: t.description.trim(),
      paymentMethod: paymentMethodOf(t),
      transfer: isTransfer(t),
    }));
}

/**
 * O banco só informa 12 meses: o que veio antes vira um saldo inicial (transferência),
 * para o saldo da Mintyo bater com o do banco
 */
export function openingEntry(accountId: string, balance: number, entries: readonly PlannedEntry[]): PlannedEntry | null {
  const done = entries.filter((e) => e.status === 'COMPLETED');
  const moved = done.reduce((sum, e) => sum + (e.type === 'INCOME' ? e.amountCents : -e.amountCents), 0);
  const opening = Math.round(balance * 100) - moved;
  if (opening === 0) return null;
  const first = entries.reduce<IsoDate | null>((min, e) => (min === null || e.date < min ? e.date : min), null);
  return {
    externalId: openingIdOf(accountId),
    date: first ? addDays(first, -1) : new Date().toISOString().slice(0, 10),
    type: opening > 0 ? 'INCOME' : 'EXPENSE',
    status: 'COMPLETED',
    amountCents: Math.abs(opening),
    description: 'Saldo inicial',
    paymentMethod: 'DEBIT',
    transfer: true,
  };
}

/** A Pluggy devolve o nome do titular ou da instituição; a pessoa conhece pelo nome do banco */
export function bankName(raw: string): string {
  const text = raw.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  if (text.includes('itau')) return 'Itaú';
  if (text.includes('nubank') || text.includes('nu pagamentos')) return 'Nubank';
  return raw.trim().slice(0, 40);
}
