import { diffInDays, isIsoDate, type IsoDate } from './dates.js';
import type { Cents } from './money.js';
import type { LedgerEntry } from './overview.js';

/** Até quando dá para adiar uma conta de uma vez */
export const MAX_RESCHEDULE_DAYS = 365;

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** 123456 -> "R$ 1.234,56" (espaço comum, que o WhatsApp não quebra estranho) */
export const formatBrl = (cents: Cents) => brl.format(cents / 100).replace(/\s/g, ' ');

/** "2026-12-10" -> "10 de dezembro" */
export function spokenDate(date: IsoDate): string {
  const [, m, d] = date.split('-').map(Number);
  return `${d} de ${MONTHS[m - 1]}`;
}

/** Motivo para não adiar a conta para essa data, ou null se pode */
export function rescheduleProblem(current: IsoDate, next: string, today: IsoDate): string | null {
  if (!isIsoDate(next)) return 'Data inválida, use AAAA-MM-DD';
  if (next === current) return 'A conta já vence nesse dia';
  if (next < today) return 'A nova data precisa ser hoje ou depois';
  if (diffInDays(today, next) > MAX_RESCHEDULE_DAYS) return 'Adie no máximo um ano para a frente';
  return null;
}

export interface ChargeInput {
  amount: Cents;
  dueDate: IsoDate;
  today: IsoDate;
  /** Do que é a cobrança: a descrição do lançamento ou a categoria */
  reference: string;
  businessName?: string | null;
  /** Para quem vai a mensagem */
  contact?: string | null;
}

/** Mensagem de cobrança educada para o WhatsApp; o tom muda se já venceu */
export function chargeMessage({ amount, dueDate, today, reference, businessName, contact }: ChargeInput): string {
  const from = businessName?.trim() ? ` Aqui é da ${businessName.trim()}.` : '';
  const what = `${formatBrl(amount)} referente a ${reference.trim()}`;
  const late = diffInDays(dueDate, today);
  const body =
    late > 0
      ? `Notamos que o pagamento de ${what}, que venceu em ${spokenDate(dueDate)}, ainda está em aberto. Consegue ver para nós?`
      : late === 0
        ? `Passando para lembrar que o pagamento de ${what} vence hoje.`
        : `Passando para lembrar do pagamento de ${what}, com vencimento em ${spokenDate(dueDate)}.`;
  const hello = contact?.trim() ? `Olá, ${contact.trim()}, tudo bem?` : 'Olá, tudo bem?';
  return `${hello}${from} ${body} Se já tiver pago, por favor desconsidere. Obrigado!`;
}

export interface BillEntry extends LedgerEntry {
  id: string;
  /** Cliente (entrada) ou fornecedor (saída), se a pessoa disse */
  contact?: string | null;
}

export interface BillGroup<T> {
  items: T[];
  total: Cents;
}

export interface BillSide<T> {
  overdue: BillGroup<T>;
  dueToday: BillGroup<T>;
  next7Days: BillGroup<T>;
  later: BillGroup<T>;
  total: Cents;
}

export interface ContactSummary {
  name: string;
  /** Em aberto: ainda a receber dele e a pagar a ele */
  receivable: Cents;
  payable: Cents;
  /** Parte do que está em aberto que já venceu */
  overdue: Cents;
  /** Já recebido dele e já pago a ele */
  received: Cents;
  paid: Cents;
  /** Último recebimento dele ou pagamento a ele (null = ainda nenhum) */
  lastDate: IsoDate | null;
}

export interface BillsBoard<T> {
  receivable: BillSide<T>;
  payable: BillSide<T>;
  contacts: ContactSummary[];
}

const sum = (items: readonly LedgerEntry[]) => items.reduce((total, e) => total + e.amountCents, 0);

function side<T extends BillEntry>(entries: readonly T[], today: IsoDate): BillSide<T> {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const group = (matches: (days: number) => boolean): BillGroup<T> => {
    const items = sorted.filter((e) => matches(diffInDays(today, e.date)));
    return { items, total: sum(items) };
  };
  return {
    overdue: group((d) => d < 0),
    dueToday: group((d) => d === 0),
    next7Days: group((d) => d > 0 && d <= 7),
    later: group((d) => d > 7),
    total: sum(sorted),
  };
}

/** Tela Contas: o que falta receber e pagar, por vencimento, e o resumo de cada cliente e fornecedor */
export function billsBoard<T extends BillEntry>(entries: readonly T[], today: IsoDate): BillsBoard<T> {
  const pending = entries.filter((e) => e.status === 'PENDING');
  const contacts = new Map<string, ContactSummary>();
  for (const e of entries) {
    const name = e.contact?.trim();
    if (!name || e.type === 'INVESTMENT') continue;
    const key = name.toLocaleLowerCase('pt-BR');
    const c = contacts.get(key) ?? { name, receivable: 0, payable: 0, overdue: 0, received: 0, paid: 0, lastDate: null };
    const income = e.type === 'INCOME';
    if (e.status === 'PENDING') {
      if (income) c.receivable += e.amountCents;
      else c.payable += e.amountCents;
      if (e.date < today) c.overdue += e.amountCents;
    } else {
      if (income) c.received += e.amountCents;
      else c.paid += e.amountCents;
      if (!c.lastDate || e.date > c.lastDate) c.lastDate = e.date;
    }
    contacts.set(key, c);
  }
  return {
    receivable: side(pending.filter((e) => e.type === 'INCOME'), today),
    payable: side(pending.filter((e) => e.type === 'EXPENSE'), today),
    // Quem tem mais em aberto primeiro; depois, quem pagou ou recebeu por último
    contacts: [...contacts.values()].sort(
      (a, b) => b.receivable + b.payable - (a.receivable + a.payable) || (b.lastDate ?? '').localeCompare(a.lastDate ?? '') || a.name.localeCompare(b.name, 'pt-BR'),
    ),
  };
}
