// Contas que se repetem todo mês (aluguel, internet, DAS, o cliente que paga todo dia 10).
// Usada pela Evolução do Saldo (lançar a próxima) e pelo Fluxo Projetado (prever as próximas).
import type { IsoDate } from './dates.js';
import type { Cents } from './money.js';
import type { LedgerEntry } from './overview.js';
import { lastDayOf, monthOf, shiftMonth, type IsoMonth, type PaymentMethod } from './result.js';

export interface CategorizedEntry extends LedgerEntry {
  category: string;
  account: string;
  paymentMethod: PaymentMethod;
}

export interface RecurringPattern {
  type: 'INCOME' | 'EXPENSE';
  category: string;
  account: string;
  paymentMethod: PaymentMethod;
  /** Valor da última vez */
  amount: Cents;
  /** Dia do mês da última vez */
  day: number;
  /** Último mês em que apareceu */
  lastMonth: IsoMonth;
  /** Meses seguidos em que apareceu */
  months: number;
}

/** Aparece uma vez por mês, nos últimos 3 meses seguidos, com valor e dia parecidos */
const MIN_MONTHS = 3;
const AMOUNT_RATIO = 1.15;
const DAY_SPREAD = 5;

export const normalize = (text: string) => text.trim().toLocaleLowerCase('pt-BR');

/** Mesmo dia em outro mês, sem passar do último dia (31 -> 28 em fevereiro) */
export function sameDayIn(month: IsoMonth, day: number): IsoDate {
  const last = Number(lastDayOf(month).slice(8, 10));
  return `${month}-${String(Math.min(day, last)).padStart(2, '0')}`;
}

/** Contas que se repetem, de qualquer status e data (pendentes futuras contam como "já lançadas"). */
export function detectRecurring(
  entries: readonly CategorizedEntry[],
  types: readonly RecurringPattern['type'][] = ['EXPENSE'],
): RecurringPattern[] {
  const groups = new Map<string, CategorizedEntry[]>();
  for (const e of entries) {
    if (e.type === 'INVESTMENT' || !types.includes(e.type)) continue;
    const key = `${e.type}:${normalize(e.category)}`;
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }

  const found: RecurringPattern[] = [];
  for (const list of groups.values()) {
    const perMonth = new Map<IsoMonth, CategorizedEntry[]>();
    for (const e of list) perMonth.set(monthOf(e.date), [...(perMonth.get(monthOf(e.date)) ?? []), e]);
    const lastMonth = [...perMonth.keys()].sort().at(-1)!;

    // Meses seguidos, de trás para a frente, com um lançamento só
    const run: CategorizedEntry[] = [];
    for (let m = lastMonth; perMonth.get(m)?.length === 1; m = shiftMonth(m, -1)) run.push(perMonth.get(m)![0]);
    if (run.length < MIN_MONTHS) continue;

    const recent = run.slice(0, MIN_MONTHS);
    const amounts = recent.map((e) => e.amountCents);
    const days = recent.map((e) => Number(e.date.slice(8, 10)));
    if (Math.min(...amounts) <= 0 || Math.max(...amounts) / Math.min(...amounts) > AMOUNT_RATIO) continue;
    if (Math.max(...days) - Math.min(...days) > DAY_SPREAD) continue;

    const latest = run[0];
    found.push({
      type: latest.type as RecurringPattern['type'],
      category: latest.category.trim(),
      account: latest.account,
      paymentMethod: latest.paymentMethod,
      amount: latest.amountCents,
      day: Number(latest.date.slice(8, 10)),
      lastMonth,
      months: run.length,
    });
  }
  return found;
}
