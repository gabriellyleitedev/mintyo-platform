import { diffInDays, type IsoDate } from './dates.js';
import type { Cents } from './money.js';
import { cashEffect, isOperating } from './overview.js';
import { detectRecurring, normalize, sameDayIn, type CategorizedEntry } from './recurring.js';
import { monthOf, sameStretch, shiftMonth, type IsoMonth, type PaymentMethod } from './result.js';

export type JourneyEntry = CategorizedEntry;

export interface Driver {
  category: string;
  kind: 'income' | 'expense';
  effect: Cents;
  now: Cents;
  before: Cents;
}

export interface JourneyMonth {
  month: IsoMonth;
  income: Cents;
  expenses: Cents;
  investments: Cents;
  result: Cents;
  endBalance: Cents;
  closed: boolean;
  count: number;
  drivers: Driver[];
}

export type MilestoneKind = 'start' | 'first-positive' | 'reserve-1' | 'reserve-3' | 'reserve-6';

export interface Milestone {
  kind: MilestoneKind;
  reached: IsoMonth | null;
  target: Cents | null;
}

export interface Reserve {
  monthlyCost: Cents;
  monthsCovered: number | null;
  next: { months: number; missing: Cents } | null;
}

export interface Projection {
  monthlyResult: Cents;
  points: { month: IsoMonth; balance: Cents }[];
}

export interface Recurring {
  category: string;
  account: string;
  paymentMethod: PaymentMethod;
  amount: Cents;
  date: IsoDate;
  months: number;
}

export interface Achievements {
  closedMonths: number;
  bestMonth: { month: IsoMonth; result: Cents } | null;
  worstMonth: { month: IsoMonth; result: Cents } | null;
  averageResult: Cents | null;
  streak: number;
  recordStreak: number;
  weeksWithEntries: number;
  totalWeeks: number;
}

export interface Journey {
  today: IsoDate;
  start: IsoDate;
  days: number;
  startBalance: Cents;
  balance: Cents;
  growth: Cents;
  growthPercent: number | null;
  months: JourneyMonth[];
  milestones: Milestone[];
  reserve: Reserve;
  projection: Projection | null;
  recurring: Recurring[];
  achievements: Achievements;
}

const PROJECTION_MONTHS = 6;
const RESERVE_GOALS = [1, 3, 6] as const;
const average = (values: readonly number[]) => Math.round(values.reduce((a, b) => a + b, 0) / values.length);

function driversOf(now: readonly JourneyEntry[], before: readonly JourneyEntry[]): Driver[] {
  const lines = new Map<string, Driver>();
  const add = (list: readonly JourneyEntry[], field: 'now' | 'before') => {
    for (const e of list) {
      if (e.status !== 'COMPLETED' || !isOperating(e)) continue;
      const kind = e.type === 'INCOME' ? 'income' : 'expense';
      const key = `${kind}:${normalize(e.category)}`;
      const line = lines.get(key) ?? { category: e.category.trim(), kind, effect: 0, now: 0, before: 0 };
      line[field] += e.amountCents;
      lines.set(key, line);
    }
  };
  add(now, 'now');
  add(before, 'before');
  return [...lines.values()]
    .map((l) => ({ ...l, effect: l.kind === 'income' ? l.now - l.before : l.before - l.now }))
    .filter((l) => l.effect !== 0)
    .sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect) || a.category.localeCompare(b.category, 'pt-BR'))
    .slice(0, 3);
}

function recurringOf(entries: readonly JourneyEntry[], currentMonth: IsoMonth): Recurring[] {
  return detectRecurring(entries, ['EXPENSE'])
    .filter((p) => p.lastMonth >= shiftMonth(currentMonth, -1) && p.lastMonth <= currentMonth)
    .map((p) => ({
      category: p.category,
      account: p.account,
      paymentMethod: p.paymentMethod,
      amount: p.amount,
      date: sameDayIn(shiftMonth(p.lastMonth, 1), p.day),
      months: p.months,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount);
}

export function journey(entries: readonly JourneyEntry[], today: IsoDate): Journey | null {
  const past = entries.filter((e) => e.date <= today);
  if (past.length === 0) return null;

  const start = past.reduce((min, e) => (e.date < min ? e.date : min), past[0].date);
  const currentMonth = monthOf(today);

  const byMonth = new Map<IsoMonth, JourneyEntry[]>();
  for (const e of past) byMonth.set(monthOf(e.date), [...(byMonth.get(monthOf(e.date)) ?? []), e]);

  const months: JourneyMonth[] = [];
  let balance = 0;
  for (let m = monthOf(start); m <= currentMonth; m = shiftMonth(m, 1)) {
    const list = byMonth.get(m) ?? [];
    const totals = { income: 0, expenses: 0, investments: 0 };
    for (const e of list) {
      balance += cashEffect(e);
      if (e.status !== 'COMPLETED' || e.transfer) continue;
      if (e.type === 'INCOME') totals.income += e.amountCents;
      else if (e.type === 'EXPENSE') totals.expenses += e.amountCents;
      else totals.investments += e.amountCents;
    }
    months.push({
      month: m,
      ...totals,
      result: totals.income - totals.expenses,
      endBalance: balance,
      closed: m < currentMonth,
      count: list.length,
      drivers: driversOf(list, (byMonth.get(shiftMonth(m, -1)) ?? []).filter((e) => m < currentMonth || sameStretch(e.date, today))),
    });
  }

  const closed = months.filter((m) => m.closed);
  const lastClosed = closed.slice(-3);

  const monthlyCost = lastClosed.length > 0 ? average(lastClosed.map((m) => m.expenses)) : months.at(-1)!.expenses;
  const monthsCovered = monthlyCost > 0 ? Math.max(balance, 0) / monthlyCost : null;
  const nextGoal = monthsCovered === null ? undefined : RESERVE_GOALS.find((g) => g > monthsCovered);

  const reserveMilestone = (goal: number): Milestone => {
    const target = monthlyCost > 0 ? goal * monthlyCost : null;
    return {
      kind: `reserve-${goal}` as MilestoneKind,
      reached: target === null ? null : (months.find((m) => m.endBalance >= target)?.month ?? null),
      target,
    };
  };

  let streak = 0;
  let recordStreak = 0;
  for (const m of closed) {
    streak = m.result > 0 ? streak + 1 : 0;
    recordStreak = Math.max(recordStreak, streak);
  }
  const best = closed.reduce<JourneyMonth | null>((b, m) => (b === null || m.result > b.result ? m : b), null);
  const worst = closed.reduce<JourneyMonth | null>((w, m) => (w === null || m.result < w.result ? m : w), null);

  const days = diffInDays(start, today) + 1;
  const weeks = new Set(past.map((e) => Math.floor(diffInDays(start, e.date) / 7)));
  const startBalance = past.filter((e) => e.date === start).reduce((sum, e) => sum + cashEffect(e), 0);
  const growth = balance - startBalance;

  return {
    today,
    start,
    days,
    startBalance,
    balance,
    growth,
    growthPercent: startBalance > 0 ? (growth / startBalance) * 100 : null,
    months,
    milestones: [
      { kind: 'start', reached: monthOf(start), target: null },
      { kind: 'first-positive', reached: months.find((m) => m.result > 0)?.month ?? null, target: null },
      ...RESERVE_GOALS.map(reserveMilestone),
    ],
    reserve: {
      monthlyCost,
      monthsCovered,
      next: nextGoal === undefined ? null : { months: nextGoal, missing: nextGoal * monthlyCost - Math.max(balance, 0) },
    },
    projection: lastClosed.length === 0 ? null : (() => {
      const monthlyResult = average(lastClosed.map((m) => m.result));
      return {
        monthlyResult,
        points: Array.from({ length: PROJECTION_MONTHS }, (_, i) => ({
          month: shiftMonth(currentMonth, i + 1),
          balance: balance + monthlyResult * (i + 1),
        })),
      };
    })(),
    recurring: recurringOf(entries, currentMonth),
    achievements: {
      closedMonths: closed.length,
      bestMonth: best && { month: best.month, result: best.result },
      worstMonth: closed.length >= 2 && worst ? { month: worst.month, result: worst.result } : null,
      averageResult: closed.length > 0 ? average(closed.map((m) => m.result)) : null,
      streak,
      recordStreak,
      weeksWithEntries: weeks.size,
      totalWeeks: Math.floor((days - 1) / 7) + 1,
    },
  };
}
