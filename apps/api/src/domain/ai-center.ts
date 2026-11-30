// Central da IA: o que a IA fez, o que ela sugere (com o porquê) e o que espera a aprovação da pessoa
import { addDays, diffInDays, type IsoDate } from './dates.js';
import { forecast } from './forecast.js';
import type { Cents } from './money.js';
import type { CategorizedEntry } from './recurring.js';
import { monthName, monthOf, monthResult, money, shiftMonth } from './result.js';

export interface CenterEntry extends CategorizedEntry {
  id: string;
  origin: 'MANUAL' | 'ASSISTANT';
  /** Dia em que foi cadastrado, no fuso da pessoa */
  createdOn: IsoDate;
}

export interface DoneItem {
  id: string;
  type: CenterEntry['type'];
  category: string;
  amount: Cents;
  date: IsoDate;
  createdOn: IsoDate;
}

export interface Done {
  /** Lançamentos feitos pela IA nos últimos 30 dias */
  count: number;
  income: Cents;
  expenses: Cents;
  /** Desde sempre */
  allTime: number;
  recent: DoneItem[];
}

export interface Suggestion {
  kind: 'cash-negative' | 'cash-low' | 'expense-up' | 'profit-down' | 'profit-up';
  tone: 'bad' | 'warn' | 'good';
  /** Curto, com o número */
  title: string;
  /** O porquê e o que fazer */
  detail: string;
  /** Pergunta pronta para o botão "Perguntar à Mintyo" */
  question: string;
}

export interface Approval {
  id: string;
  kind: 'receive' | 'pay' | 'invest';
  category: string;
  account: string;
  amount: Cents;
  date: IsoDate;
  /** Dias de atraso (0 quando ainda não venceu) */
  daysLate: number;
}

export interface AiCenter {
  today: IsoDate;
  done: Done;
  suggestions: Suggestion[];
  approvals: Approval[];
}

const WINDOW = 30;
const RECENT_DONE = 5;
const MAX_SUGGESTIONS = 5;
const MAX_EXPENSE_UP = 2;
const APPROVAL_DAYS = 7;
// Gasto que subiu pelo menos 20% e R$ 100: abaixo disso é ruído
const EXPENSE_UP_PERCENT = 20;
const EXPENSE_UP_MIN: Cents = 10000;

const TONE_ORDER: Record<Suggestion['tone'], number> = { bad: 0, warn: 1, good: 2 };
const KIND: Record<CenterEntry['type'], Approval['kind']> = { INCOME: 'receive', EXPENSE: 'pay', INVESTMENT: 'invest' };

const sum = (list: readonly CenterEntry[]) => list.reduce((s, e) => s + e.amountCents, 0);
const inRange = (date: IsoDate, from: IsoDate, to: IsoDate) => date >= from && date <= to;

function done(entries: readonly CenterEntry[], today: IsoDate): Done {
  const byAi = entries.filter((e) => e.origin === 'ASSISTANT');
  const lately = byAi.filter((e) => inRange(e.createdOn, addDays(today, -(WINDOW - 1)), today));
  return {
    count: lately.length,
    income: sum(lately.filter((e) => e.type === 'INCOME')),
    expenses: sum(lately.filter((e) => e.type !== 'INCOME')),
    allTime: byAi.length,
    recent: [...lately]
      .sort((a, b) => b.createdOn.localeCompare(a.createdOn) || b.id.localeCompare(a.id))
      .slice(0, RECENT_DONE)
      .map(({ id, type, category, amountCents, date, createdOn }) => ({ id, type, category, amount: amountCents, date, createdOn })),
  };
}

/** Saldo negativo ou baixo nos próximos 30 dias, com o mesmo cálculo do Fluxo Projetado */
function cashSuggestions(entries: readonly CenterEntry[], today: IsoDate): Suggestion[] {
  return forecast(entries, today, 30).alerts.flatMap((a): Suggestion[] => {
    if (a.kind === 'negative') return [{ kind: 'cash-negative', tone: 'bad', title: a.title, detail: a.detail, question: 'Como eu evito que o saldo fique negativo?' }];
    if (a.kind === 'low') return [{ kind: 'cash-low', tone: 'warn', title: a.title, detail: a.detail, question: 'O que eu posso adiar para o caixa não ficar apertado?' }];
    return [];
  });
}

/** Categoria de despesa que gastou bem mais nos últimos 30 dias do que na média dos 3 meses antes */
function expenseUp(entries: readonly CenterEntry[], today: IsoDate): Suggestion[] {
  const nowFrom = addDays(today, -(WINDOW - 1));
  const beforeFrom = addDays(nowFrom, -3 * WINDOW);
  const beforeTo = addDays(nowFrom, -1);
  const paid = entries.filter((e) => e.type === 'EXPENSE' && e.status === 'COMPLETED');

  const totals = new Map<string, { now: Cents; before: Cents }>();
  for (const e of paid) {
    const t = totals.get(e.category) ?? { now: 0, before: 0 };
    if (inRange(e.date, nowFrom, today)) t.now += e.amountCents;
    else if (inRange(e.date, beforeFrom, beforeTo)) t.before += e.amountCents;
    totals.set(e.category, t);
  }

  return [...totals]
    .map(([category, t]) => ({ category, now: t.now, average: Math.round(t.before / 3) }))
    .filter((c) => c.average > 0 && c.now - c.average >= EXPENSE_UP_MIN && (c.now / c.average - 1) * 100 >= EXPENSE_UP_PERCENT)
    .sort((a, b) => b.now - b.average - (a.now - a.average))
    .slice(0, MAX_EXPENSE_UP)
    .map((c) => ({
      kind: 'expense-up',
      tone: 'warn',
      title: `${c.category} subiu ${Math.round((c.now / c.average - 1) * 100)}%`,
      detail: `${money(c.now)} nos últimos 30 dias, contra ${money(c.average)} na média dos 3 meses antes. Vale ver o que mudou e renegociar.`,
      question: `Por que ${c.category} subiu tanto?`,
    }));
}

/** O lucro do último mês fechado contra o mês anterior, com a categoria que mais pesou */
function profitChange(entries: readonly CenterEntry[], today: IsoDate): Suggestion[] {
  const month = shiftMonth(monthOf(today), -1);
  const r = monthResult(entries, month);
  const change = r.insights.find((i) => i.kind === 'change');
  if (!change) return [];
  const diff = r.result - r.previous.result;
  const name = monthName(month);
  return diff < 0
    ? [{ kind: 'profit-down', tone: 'bad', title: `Lucro de ${name} caiu ${money(-diff)}`, detail: change.detail, question: `Por que o lucro de ${name} caiu?` }]
    : [{ kind: 'profit-up', tone: 'good', title: `Lucro de ${name} subiu ${money(diff)}`, detail: change.detail, question: `O que fez o lucro de ${name} subir?` }];
}

/** Pendências atrasadas ou que vencem nos próximos 7 dias: as atrasadas primeiro */
function approvals(entries: readonly CenterEntry[], today: IsoDate): Approval[] {
  const until = addDays(today, APPROVAL_DAYS);
  return entries
    .filter((e) => e.status === 'PENDING' && e.date <= until)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .map((e) => ({
      id: e.id,
      kind: KIND[e.type],
      category: e.category,
      account: e.account,
      amount: e.amountCents,
      date: e.date,
      daysLate: Math.max(diffInDays(e.date, today), 0),
    }));
}

export function aiCenter(entries: readonly CenterEntry[], today: IsoDate): AiCenter {
  const suggestions = [...cashSuggestions(entries, today), ...expenseUp(entries, today), ...profitChange(entries, today)]
    .sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone])
    .slice(0, MAX_SUGGESTIONS);
  return { today, done: done(entries, today), suggestions, approvals: approvals(entries, today) };
}
