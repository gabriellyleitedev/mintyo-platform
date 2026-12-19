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
  category?: string | null;
  amountInAccountCurrency?: number | null;
  creditCardMetadata?: { installmentNumber?: number | null; totalInstallments?: number | null } | null;
}

export interface PlannedEntry {
  externalId: string;
  date: IsoDate;
  type: 'INCOME' | 'EXPENSE' | 'INVESTMENT';
  category: string;
  status: 'COMPLETED' | 'PENDING';
  amountCents: Cents;
  description: string;
  paymentMethod: 'PIX' | 'DEBIT' | 'CREDIT';
  transfer: boolean;
}

const toCents = (reais: number): Cents => Math.round(Math.abs(reais) * 100);

/** Compra em outra moeda: vale o que o banco cobrou em reais */
const reaisOf = (t: PluggyTransaction) => (t.currencyCode === 'BRL' ? t.amount : (t.amountInAccountCurrency ?? 0));

const describe = (t: PluggyTransaction) => {
  const { installmentNumber: n, totalInstallments: total } = t.creditCardMetadata ?? {};
  return `${t.description.trim()}${n && total && total > 1 ? ` (${n}/${total})` : ''}`;
};

const CATEGORIES: Record<string, string> = {
  Shopping: 'Compras', 'Taxi and ride-hailing': 'Transporte', Services: 'Serviços', Groceries: 'Mercado', Clothing: 'Roupas',
  Telecommunications: 'Telefone e internet', Mobile: 'Telefone e internet', 'Loans and financing': 'Empréstimos', Loans: 'Empréstimos',
  'Eating out': 'Alimentação fora', 'Food and drinks': 'Alimentação fora', 'Food delivery': 'Delivery', Rent: 'Aluguel', Housing: 'Moradia',
  Electricity: 'Luz', Gas: 'Gás', 'Wellness and fitness': 'Saúde e bem-estar', Pharmacy: 'Farmácia', 'Sports goods': 'Esportes',
  Houseware: 'Casa', Electronics: 'Eletrônicos', University: 'Educação', School: 'Educação', Education: 'Educação',
  'Pet supplies and vet': 'Pets', 'Digital services': 'Serviços digitais', Leisure: 'Lazer', 'Kids and toys': 'Crianças',
  Accomodation: 'Hospedagem', 'Vehicle insurance': 'Seguros', 'Tax on financial operations': 'Impostos', 'Bank fees': 'Tarifas bancárias',
  'Proceeds interests and dividends': 'Rendimentos', 'Fixed income': 'Rendimentos', Investments: 'Investimentos',
  Transfers: 'Transferências', 'Transfer - PIX': 'Transferências', 'Transfer - Bank Slip': 'Transferências', 'Transfer - Internal': 'Transferências',
  'Same person transfer': 'Transferências', 'Credit card payment': 'Fatura do cartão',
};

const categoryOf = (t: PluggyTransaction) => (/fatura/i.test(t.description) && t.type === 'DEBIT' ? 'Fatura do cartão' : (CATEGORIES[t.category ?? ''] ?? 'Outros'));

/** Dinheiro que só muda de lugar: resgate, fatura paga e envio para outra conta da própria pessoa */
const isTransfer = (t: PluggyTransaction) =>
  t.operationType === 'RESGATE_APLIC_FINANCEIRA' ||
  (t.category === 'Investments' && t.type === 'CREDIT') ||
  t.category === 'Same person transfer' ||
  categoryOf(t) === 'Fatura do cartão';

const typeOf = (t: PluggyTransaction): PlannedEntry['type'] =>
  t.type === 'CREDIT' ? 'INCOME' : t.category === 'Investments' ? 'INVESTMENT' : 'EXPENSE';

const paymentMethodOf = (t: PluggyTransaction): PlannedEntry['paymentMethod'] => (t.operationType === 'PIX' ? 'PIX' : 'DEBIT');

export const externalIdOf = (transactionId: string) => `pluggy:${transactionId}`;
export const openingIdOf = (accountId: string) => `pluggy:${accountId}:abertura`;
/** O banco costuma informar o vencimento da fatura já fechada: se passou, o que está em aberto vence no mês seguinte */
export function nextDueDate(due: IsoDate, today: IsoDate): IsoDate {
  const [year, month, day] = due.split('-').map(Number) as [number, number, number];
  let date = due;
  for (let ahead = 1; date < today; ahead++) {
    const last = new Date(Date.UTC(year, month + ahead, 0)).getUTCDate();
    date = new Date(Date.UTC(year, month - 1 + ahead, Math.min(day, last))).toISOString().slice(0, 10);
  }
  return date;
}

export const billIdOf = (cardId: string) => `pluggy:${cardId}:fatura`;

/** O tipo vem do banco (DEBIT/CREDIT); o sinal do valor muda entre conta e cartão. O que ainda vai acontecer fica a pagar */
export function planAccount(transactions: readonly PluggyTransaction[], today: IsoDate, card = false): PlannedEntry[] {
  return transactions
    .filter((t) => toCents(reaisOf(t)) > 0)
    .map((t) => ({
      externalId: externalIdOf(t.id),
      date: t.date.slice(0, 10),
      type: typeOf(t),
      category: categoryOf(t),
      status: (!card && t.status === 'PENDING') || t.date.slice(0, 10) > today ? 'PENDING' : 'COMPLETED',
      amountCents: toCents(reaisOf(t)),
      description: describe(t),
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
    category: 'Saldo inicial',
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
