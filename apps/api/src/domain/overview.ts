import { addDays, diffInDays, type IsoDate } from './dates.js';
import type { Cents } from './money.js';

export interface LedgerEntry {
  type: 'INCOME' | 'EXPENSE' | 'INVESTMENT';
  status: 'COMPLETED' | 'PENDING';
  amountCents: Cents;
  date: IsoDate;
  /** Dinheiro que só muda de lugar (fatura, resgate, saldo inicial): mexe no saldo, mas não é ganho nem gasto */
  transfer?: boolean;
  card?: boolean;
}

export const isOperating = (entry: Pick<LedgerEntry, 'type' | 'transfer'>) => entry.type !== 'INVESTMENT' && !entry.transfer;

const isCompleted = (entry: LedgerEntry) => entry.status === 'COMPLETED';
const isPending = (entry: LedgerEntry) => entry.status === 'PENDING';
const signed = (entry: LedgerEntry): Cents => (entry.type === 'INCOME' ? entry.amountCents : -entry.amountCents);

/** Compra no cartão não tira dinheiro da conta: o dinheiro sai quando a fatura é paga */
export const cashEffect = (entry: LedgerEntry): Cents => (isCompleted(entry) && !entry.card ? signed(entry) : 0);

export function balanceAt(entries: readonly LedgerEntry[], date: IsoDate): Cents {
  return entries.reduce((sum, entry) => (entry.date <= date ? sum + cashEffect(entry) : sum), 0);
}

export interface PeriodTotals {
  income: Cents;
  expenses: Cents;
  investments: Cents;
  result: Cents;
}

export function periodTotals(entries: readonly LedgerEntry[], start: IsoDate, end: IsoDate): PeriodTotals {
  const totals = { income: 0, expenses: 0, investments: 0 };
  for (const entry of entries) {
    if (!isCompleted(entry) || entry.date < start || entry.date > end) continue;
    if (entry.transfer) continue;
    if (entry.type === 'INCOME') totals.income += entry.amountCents;
    else if (entry.type === 'EXPENSE') totals.expenses += entry.amountCents;
    else totals.investments += entry.amountCents;
  }
  return { ...totals, result: totals.income - totals.expenses };
}

export interface BalancePoint {
  date: IsoDate;
  balance: Cents;
  movement: Cents;
}

export function balanceSeries(entries: readonly LedgerEntry[], today: IsoDate, days: number): BalancePoint[] {
  const start = addDays(today, -(days - 1));
  let balance = balanceAt(entries, addDays(start, -1));

  const movementByDay = new Map<IsoDate, Cents>();
  for (const entry of entries) {
    if (entry.date < start || entry.date > today) continue;
    movementByDay.set(entry.date, (movementByDay.get(entry.date) ?? 0) + cashEffect(entry));
  }

  return Array.from({ length: days }, (_, i) => {
    const date = addDays(start, i);
    const movement = movementByDay.get(date) ?? 0;
    balance += movement;
    return { date, balance, movement };
  });
}

export function projectedBalance(entries: readonly LedgerEntry[], today: IsoDate, days: number): Cents {
  const limit = addDays(today, days);
  const pending = entries.filter((e) => isPending(e) && e.date <= limit).reduce((sum, e) => sum + signed(e), 0);
  return balanceAt(entries, today) + pending;
}

export interface PendingGroup<T> {
  items: T[];
  total: Cents;
}

export interface PendingByUrgency<T> {
  overdue: PendingGroup<T>;
  dueToday: PendingGroup<T>;
  next7Days: PendingGroup<T>;
}

export function pendingByUrgency<T extends LedgerEntry>(entries: readonly T[], today: IsoDate): PendingByUrgency<T> {
  const group = (matches: (days: number) => boolean): PendingGroup<T> => {
    const items = entries
      .filter((e) => isPending(e) && matches(diffInDays(today, e.date)))
      .sort((a, b) => a.date.localeCompare(b.date));
    return { items, total: items.reduce((sum, e) => sum + e.amountCents, 0) };
  };

  return {
    overdue: group((days) => days < 0),
    dueToday: group((days) => days === 0),
    next7Days: group((days) => days > 0 && days <= 7),
  };
}

export interface WeekDay {
  date: IsoDate;
  income: Cents;
  expenses: Cents;
  plannedIncome: Cents;
  plannedExpenses: Cents;
}

export interface WeekSummary {
  start: IsoDate;
  end: IsoDate;
  income: Cents;
  expenses: Cents;
  result: Cents;
  plannedIncome: Cents;
  plannedExpenses: Cents;
  days: WeekDay[];
}

export const weekStart = (date: IsoDate): IsoDate => addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));

export function weekSummary(entries: readonly LedgerEntry[], date: IsoDate): WeekSummary {
  const start = weekStart(date);
  const days: WeekDay[] = Array.from({ length: 7 }, (_, i) => ({ date: addDays(start, i), income: 0, expenses: 0, plannedIncome: 0, plannedExpenses: 0 }));
  const byDate = new Map(days.map((d) => [d.date, d]));

  for (const entry of entries) {
    const day = byDate.get(entry.date);
    if (!day || !isOperating(entry)) continue;
    const incoming = entry.type === 'INCOME';
    if (isCompleted(entry)) {
      if (incoming) day.income += entry.amountCents;
      else day.expenses += entry.amountCents;
    } else if (incoming) day.plannedIncome += entry.amountCents;
    else day.plannedExpenses += entry.amountCents;
  }

  const total = (key: keyof Omit<WeekDay, 'date'>) => days.reduce((sum, d) => sum + d[key], 0);
  const income = total('income');
  const expenses = total('expenses');
  return {
    start,
    end: addDays(start, 6),
    income,
    expenses,
    result: income - expenses,
    plannedIncome: total('plannedIncome'),
    plannedExpenses: total('plannedExpenses'),
    days,
  };
}
