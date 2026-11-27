// Resultado do mês (DRE simples): receitas − despesas, separadas por categoria.
// Conta só o que já foi pago/recebido. Investimento não é despesa: aparece à parte.
// Também explica o mês: melhor dia da semana, mapa de calor por forma de pagamento e frases prontas.
import { isValidDate, type IsoDate } from './dates.js';
import type { Cents } from './money.js';
import type { LedgerEntry } from './overview.js';

/** Mês de calendário "AAAA-MM" */
export type IsoMonth = string;

export type PaymentMethod = 'PIX' | 'DEBIT' | 'CREDIT' | 'CASH';
export const PAYMENT_METHODS: readonly PaymentMethod[] = ['PIX', 'DEBIT', 'CREDIT', 'CASH'];

export interface ResultEntry extends LedgerEntry {
  category: string;
  paymentMethod: PaymentMethod;
}

export interface CategoryLine {
  category: string;
  amount: Cents;
}

export interface ResultSection {
  total: Cents;
  /** Da maior para a menor; empate em ordem alfabética */
  byCategory: CategoryLine[];
}

export interface MonthTotals {
  month: IsoMonth;
  income: Cents;
  expenses: Cents;
  result: Cents;
}

export interface WeekdayTotal {
  /** 0 = domingo … 6 = sábado */
  weekday: number;
  income: Cents;
  /** Quantas entradas pagas caíram nesse dia da semana */
  count: number;
}

export interface PaymentHeatRow {
  method: PaymentMethod;
  /** Entradas pagas por semana do mês: [dias 1–7, 8–14, 15–21, 22–28, 29+] */
  weeks: Cents[];
  total: Cents;
}

export interface Insight {
  tone: 'good' | 'bad' | 'neutral';
  /** O que a frase explica (a tela escolhe o ícone e o rótulo por aqui) */
  kind: 'change' | 'biggest-expense' | 'best-day' | 'break-even';
  /** Curto, com o número: "Lucro subiu R$ 298,50" */
  title: string;
  /** Uma linha explicando o título */
  detail: string;
}

export interface MonthResult {
  month: IsoMonth;
  income: ResultSection;
  expenses: ResultSection;
  /** Quanto foi investido no mês (fora do lucro) */
  investments: Cents;
  /** receitas − despesas */
  result: Cents;
  /** Lucro ÷ receitas, em %. Null quando não houve receita */
  marginPercent: number | null;
  previous: MonthTotals;
  /** Variação contra o mês anterior, em %. Null quando o mês anterior foi zero */
  change: { income: number | null; expenses: number | null };
  /** Entradas pagas por dia da semana (domingo a sábado) */
  byWeekday: WeekdayTotal[];
  /** Entradas pagas por forma de pagamento × semana do mês */
  paymentHeatmap: PaymentHeatRow[];
  /** Frases prontas que explicam o mês, da mais importante para a menos */
  insights: Insight[];
}

export function isIsoMonth(value: string): value is IsoMonth {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  return match !== null && isValidDate(Number(match[1]), Number(match[2]), 1);
}

export const monthOf = (date: IsoDate): IsoMonth => date.slice(0, 7);

/** Soma `delta` meses: shiftMonth('2026-01', -1) = '2025-12' */
export function shiftMonth(month: IsoMonth, delta: number): IsoMonth {
  const [year, m] = month.split('-').map(Number);
  const index = year * 12 + (m - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

export const firstDayOf = (month: IsoMonth): IsoDate => `${month}-01`;

export function lastDayOf(month: IsoMonth): IsoDate {
  const [year, m] = month.split('-').map(Number);
  return `${month}-${String(new Date(Date.UTC(year, m, 0)).getUTCDate()).padStart(2, '0')}`;
}

export function percentChange(previous: Cents, current: Cents): number | null {
  return previous === 0 ? null : ((current - previous) / Math.abs(previous)) * 100;
}

const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
/** R$ 1.500,00 com espaço comum (o Intl usa um espaço especial) */
export const money = (cents: Cents) => brl.format(cents / 100).replace(/\s/g, ' ');
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const monthName = (month: IsoMonth) => MONTHS[Number(month.slice(5, 7)) - 1];
const weekdayOf = (date: IsoDate) => new Date(`${date}T00:00:00Z`).getUTCDay();
const weekOfMonth = (date: IsoDate) => Math.min(Math.floor((Number(date.slice(8, 10)) - 1) / 7), 4);

function section(entries: readonly ResultEntry[]): ResultSection {
  const totals = new Map<string, Cents>();
  for (const e of entries) totals.set(e.category, (totals.get(e.category) ?? 0) + e.amountCents);
  const byCategory = [...totals]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category, 'pt-BR'));
  return { total: byCategory.reduce((sum, line) => sum + line.amount, 0), byCategory };
}

function byWeekday(incomes: readonly ResultEntry[]): WeekdayTotal[] {
  const days = Array.from({ length: 7 }, (_, weekday) => ({ weekday, income: 0, count: 0 }));
  for (const e of incomes) {
    const day = days[weekdayOf(e.date)];
    day.income += e.amountCents;
    day.count += 1;
  }
  return days;
}

function paymentHeatmap(incomes: readonly ResultEntry[]): PaymentHeatRow[] {
  return PAYMENT_METHODS.map((method) => {
    const weeks = [0, 0, 0, 0, 0];
    for (const e of incomes) if (e.paymentMethod === method) weeks[weekOfMonth(e.date)] += e.amountCents;
    return { method, weeks, total: weeks.reduce((a, b) => a + b, 0) };
  });
}

interface SectionPair {
  income: ResultSection;
  expenses: ResultSection;
  result: Cents;
}

const amountOf = (s: ResultSection, category: string) => s.byCategory.find((l) => l.category === category)?.amount ?? 0;
const categoriesOf = (a: ResultSection, b: ResultSection) => [...new Set([...a.byCategory, ...b.byCategory].map((l) => l.category))];

/** Por que o lucro mudou: a categoria que mais mexeu no lucro (receita a mais ajuda, despesa a mais atrapalha). */
function changeInsight(month: IsoMonth, now: SectionPair, before: SectionPair): Insight | null {
  if (before.income.total === 0 && before.expenses.total === 0) return null;
  const diff = now.result - before.result;
  if (diff === 0) return null;

  const effects = [
    ...categoriesOf(now.income, before.income).map((category) => ({
      category, kind: 'income' as const, effect: amountOf(now.income, category) - amountOf(before.income, category),
    })),
    ...categoriesOf(now.expenses, before.expenses).map((category) => ({
      category, kind: 'expense' as const, effect: amountOf(before.expenses, category) - amountOf(now.expenses, category),
    })),
  ];
  const previousName = monthName(shiftMonth(month, -1));

  if (diff < 0) {
    const worst = effects.sort((a, b) => a.effect - b.effect)[0];
    let why = '';
    if (worst && worst.effect < 0) {
      why = worst.kind === 'expense'
        ? ` ${worst.category} subiu ${money(-worst.effect)}.`
        : ` ${worst.category} entrou ${money(-worst.effect)} a menos.`;
    }
    return { tone: 'bad', kind: 'change', title: `Lucro caiu ${money(-diff)}`, detail: `Em relação a ${previousName}.${why}` };
  }

  const best = effects.sort((a, b) => b.effect - a.effect)[0];
  let why = '';
  if (best && best.effect > 0) {
    why = best.kind === 'income'
      ? ` ${best.category} trouxe ${money(best.effect)} a mais.`
      : ` ${best.category} caiu ${money(best.effect)}.`;
  }
  return { tone: 'good', kind: 'change', title: `Lucro subiu ${money(diff)}`, detail: `Em relação a ${previousName}.${why}` };
}

/** Frases do mês: por que o lucro mudou, o que mais pesa, o melhor dia e quanto faltou para empatar. */
function buildInsights(month: IsoMonth, now: SectionPair, before: SectionPair, weekdays: readonly WeekdayTotal[]): Insight[] {
  if (now.income.total === 0 && now.expenses.total === 0) return [];
  const insights: Insight[] = [];

  const change = changeInsight(month, now, before);
  if (change) insights.push(change);

  const biggest = now.expenses.byCategory[0];
  if (biggest && now.income.total > 0) {
    const share = (biggest.amount / now.income.total) * 100;
    insights.push({
      tone: share >= 30 ? 'bad' : 'neutral',
      kind: 'biggest-expense',
      title: `${biggest.category} leva ${Math.round(share)}%`,
      detail: `É a sua maior despesa: ${money(biggest.amount)} de tudo o que entrou.`,
    });
  } else if (biggest) {
    insights.push({
      tone: 'bad',
      kind: 'biggest-expense',
      title: 'Nada entrou',
      detail: `Saíram ${money(now.expenses.total)}. A maior saída foi ${biggest.category}.`,
    });
  }

  const bestDay = [...weekdays].sort((a, b) => b.income - a.income)[0];
  if (bestDay && bestDay.income > 0) {
    insights.push({
      tone: 'neutral',
      kind: 'best-day',
      title: `${capitalize(WEEKDAYS[bestDay.weekday])} vende mais`,
      detail: `${money(bestDay.income)} em entradas nesse dia da semana.`,
    });
  }

  if (now.result < 0) {
    insights.push({
      tone: 'bad',
      kind: 'break-even',
      title: `Faltaram ${money(-now.result)}`,
      detail: 'Em vendas para empatar, ou o mesmo valor a menos em despesas.',
    });
  }
  return insights;
}

export function monthResult(entries: readonly ResultEntry[], month: IsoMonth): MonthResult {
  const completedIn = (m: IsoMonth) => entries.filter((e) => e.status === 'COMPLETED' && monthOf(e.date) === m);
  const ofType = (list: readonly ResultEntry[], type: ResultEntry['type']) => list.filter((e) => e.type === type);

  const current = completedIn(month);
  const incomes = ofType(current, 'INCOME');
  const income = section(incomes);
  const expenses = section(ofType(current, 'EXPENSE'));
  const investments = section(ofType(current, 'INVESTMENT')).total;
  const result = income.total - expenses.total;

  const before = completedIn(shiftMonth(month, -1));
  const prevIncome = section(ofType(before, 'INCOME'));
  const prevExpenses = section(ofType(before, 'EXPENSE'));
  const prevResult = prevIncome.total - prevExpenses.total;

  const weekdays = byWeekday(incomes);

  return {
    month,
    income,
    expenses,
    investments,
    result,
    marginPercent: income.total === 0 ? null : (result / income.total) * 100,
    previous: { month: shiftMonth(month, -1), income: prevIncome.total, expenses: prevExpenses.total, result: prevResult },
    change: { income: percentChange(prevIncome.total, income.total), expenses: percentChange(prevExpenses.total, expenses.total) },
    byWeekday: weekdays,
    paymentHeatmap: paymentHeatmap(incomes),
    insights: buildInsights(
      month,
      { income, expenses, result },
      { income: prevIncome, expenses: prevExpenses, result: prevResult },
      weekdays,
    ),
  };
}
