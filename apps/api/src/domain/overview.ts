// Cálculos da Visão Geral. Mesmas regras de apps/web/src/domain/resumo.ts.
import { addDays, diffInDays, type IsoDate } from './dates.js';
import type { Cents } from './money.js';

export interface LedgerEntry {
  type: 'INCOME' | 'EXPENSE' | 'INVESTMENT';
  status: 'COMPLETED' | 'PENDING';
  amountCents: Cents;
  date: IsoDate;
}

const isCompleted = (entry: LedgerEntry) => entry.status === 'COMPLETED';
const isPending = (entry: LedgerEntry) => entry.status === 'PENDING';
const signed = (entry: LedgerEntry): Cents => (entry.type === 'INCOME' ? entry.amountCents : -entry.amountCents);

/** Efeito no caixa de um lançamento realizado: entrada soma, saída e investimento subtraem. */
export const cashEffect = (entry: LedgerEntry): Cents => (isCompleted(entry) ? signed(entry) : 0);

/** Saldo em caixa ao final do dia `date` (inclusive). */
export function balanceAt(entries: readonly LedgerEntry[], date: IsoDate): Cents {
  return entries.reduce((sum, entry) => (entry.date <= date ? sum + cashEffect(entry) : sum), 0);
}

export interface PeriodTotals {
  income: Cents;
  expenses: Cents;
  investments: Cents;
  /** entradas − saídas (investimento não é despesa) */
  result: Cents;
}

/** Totais realizados entre `start` e `end` (inclusive). */
export function periodTotals(entries: readonly LedgerEntry[], start: IsoDate, end: IsoDate): PeriodTotals {
  const totals = { income: 0, expenses: 0, investments: 0 };
  for (const entry of entries) {
    if (!isCompleted(entry) || entry.date < start || entry.date > end) continue;
    if (entry.type === 'INCOME') totals.income += entry.amountCents;
    else if (entry.type === 'EXPENSE') totals.expenses += entry.amountCents;
    else totals.investments += entry.amountCents;
  }
  return { ...totals, result: totals.income - totals.expenses };
}

export interface BalancePoint {
  date: IsoDate;
  balance: Cents;
  /** Movimento líquido do dia */
  movement: Cents;
}

/** Saldo ao final de cada um dos últimos `days` dias, terminando em `today`. */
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

/** Saldo daqui a `days` dias: saldo atual + pendências até lá (inclusive as atrasadas). */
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
  /** Vencem nos próximos 7 dias, sem contar hoje */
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
  /** Entrou e saiu de verdade (pago/recebido) */
  income: Cents;
  expenses: Cents;
  /** Ainda a receber e a pagar nesse dia */
  plannedIncome: Cents;
  plannedExpenses: Cents;
}

export interface WeekSummary {
  /** Segunda-feira da semana */
  start: IsoDate;
  /** Domingo */
  end: IsoDate;
  income: Cents;
  expenses: Cents;
  /** entradas − saídas (investimento fica de fora, como no mês) */
  result: Cents;
  plannedIncome: Cents;
  plannedExpenses: Cents;
  /** Segunda a domingo */
  days: WeekDay[];
}

/** Segunda-feira da semana de `date` */
export const weekStart = (date: IsoDate): IsoDate => addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));

/** A semana (segunda a domingo) que contém `date`: o que entrou, saiu e ainda está previsto, dia a dia. */
export function weekSummary(entries: readonly LedgerEntry[], date: IsoDate): WeekSummary {
  const start = weekStart(date);
  const days: WeekDay[] = Array.from({ length: 7 }, (_, i) => ({ date: addDays(start, i), income: 0, expenses: 0, plannedIncome: 0, plannedExpenses: 0 }));
  const byDate = new Map(days.map((d) => [d.date, d]));

  for (const entry of entries) {
    const day = byDate.get(entry.date);
    if (!day || entry.type === 'INVESTMENT') continue;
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
