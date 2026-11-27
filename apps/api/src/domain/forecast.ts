// Fluxo de Caixa Projetado: o saldo dia a dia daqui até 6 meses.
// Três graus de certeza, sempre separados:
//   confirmado = pendências já lançadas (inclusive as atrasadas, que entram amanhã);
//   provável   = contas que se repetem todo mês (entradas e saídas) e ainda não foram lançadas;
//   estimado   = o resto do dia a dia, pela média dos últimos 90 dias, com uma faixa de "pode variar".
// Também avisa o que vai dar problema (com a saída) e diz o quanto a previsão acertou no mês passado.
import { addDays, diffInDays, startOfYear, type IsoDate } from './dates.js';
import type { Cents } from './money.js';
import { balanceAt, periodTotals } from './overview.js';
import { detectRecurring, normalize, sameDayIn, type CategorizedEntry, type RecurringPattern } from './recurring.js';
import { firstDayOf, lastDayOf, money, monthOf, shiftMonth, type IsoMonth, type PaymentMethod } from './result.js';

export const HORIZONS = [30, 60, 90, 180] as const;
export type Horizon = (typeof HORIZONS)[number];

export type Certainty = 'confirmed' | 'probable';

export interface ForecastItem {
  date: IsoDate;
  type: 'INCOME' | 'EXPENSE' | 'INVESTMENT';
  category: string;
  account: string;
  paymentMethod: PaymentMethod;
  amount: Cents;
  certainty: Certainty;
  /** Pendência com data que já passou: no saldo, entra amanhã */
  overdue: boolean;
}

export interface ForecastDay {
  date: IsoDate;
  /** Tudo o que entra no dia (confirmado + provável + estimado) */
  income: Cents;
  expenses: Cents;
  balance: Cents;
  /** Faixa do "pode variar" */
  low: Cents;
  high: Cents;
}

export interface CertaintyTotals {
  confirmed: Cents;
  probable: Cents;
  estimated: Cents;
  total: Cents;
}

export interface ForecastAlert {
  kind: 'negative' | 'low' | 'overdue' | 'mei';
  tone: 'bad' | 'warn';
  /** Dia em que acontece (null para as atrasadas) */
  date: IsoDate | null;
  /** Curto, com o número */
  title: string;
  /** O que fazer */
  detail: string;
}

export interface Accuracy {
  month: IsoMonth;
  /** Resultado (entradas − saídas) que a previsão teria dado no começo do mês */
  predicted: Cents;
  actual: Cents;
  /** 0 a 100 */
  percent: number;
}

export interface Forecast {
  today: IsoDate;
  horizon: Horizon;
  until: IsoDate;
  balance: Cents;
  endBalance: Cents;
  income: CertaintyTotals;
  expenses: CertaintyTotals;
  lowest: { date: IsoDate; balance: Cents };
  /** Quanto do que se move é confirmado ou provável (0 a 100) */
  confidence: number;
  /** Média do dia a dia usada no estimado; null com menos de 14 dias de histórico */
  estimate: { incomePerDay: Cents; expensesPerDay: Cents; basedOnDays: number } | null;
  /** Saldo dos últimos 30 dias, para a linha do "real" antes de hoje */
  history: { date: IsoDate; balance: Cents }[];
  days: ForecastDay[];
  items: ForecastItem[];
  alerts: ForecastAlert[];
  accuracy: Accuracy | null;
}

const WINDOW_DAYS = 90;
const MIN_HISTORY_DAYS = 14;
const HISTORY_DAYS = 30;
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MONTHS_LONG = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const shortDate = (d: IsoDate) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const monthName = (m: IsoMonth) => MONTHS_LONG[Number(m.slice(5, 7)) - 1];
const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
const keyOf = (type: string, category: string) => `${type}:${normalize(category)}`;

interface Estimate {
  incomePerDay: Cents;
  expensesPerDay: Cents;
  /** Quanto o resultado por dia costuma variar (meia amplitude entre blocos de 30 dias) */
  spreadPerDay: Cents;
  basedOnDays: number;
}

/** Média do dia a dia (sem as contas fixas) nos últimos 90 dias até `cutoff`. */
function estimateOf(entries: readonly CategorizedEntry[], cutoff: IsoDate, fixed: ReadonlySet<string>): Estimate | null {
  const done = entries.filter((e) => e.status === 'COMPLETED' && e.date <= cutoff);
  if (done.length === 0) return null;
  const first = done.reduce((min, e) => (e.date < min ? e.date : min), done[0].date);
  const days = Math.min(WINDOW_DAYS, diffInDays(first, cutoff) + 1);
  if (days < MIN_HISTORY_DAYS) return null;

  const start = addDays(cutoff, -(days - 1));
  const daily = done.filter((e) => e.date >= start && e.type !== 'INVESTMENT' && !fixed.has(keyOf(e.type, e.category)));
  const incomeOf = (list: readonly CategorizedEntry[]) => sum(list.filter((e) => e.type === 'INCOME').map((e) => e.amountCents));
  const expensesOf = (list: readonly CategorizedEntry[]) => sum(list.filter((e) => e.type === 'EXPENSE').map((e) => e.amountCents));

  // Variação: o resultado por dia em blocos de 30 dias; com um bloco só, 25% do resultado diário
  const blocks: number[] = [];
  for (let end = cutoff; diffInDays(start, end) >= 29; end = addDays(end, -30)) {
    const from = addDays(end, -29);
    const block = daily.filter((e) => e.date >= from && e.date <= end);
    blocks.push((incomeOf(block) - expensesOf(block)) / 30);
  }
  const incomePerDay = Math.round(incomeOf(daily) / days);
  const expensesPerDay = Math.round(expensesOf(daily) / days);
  const spreadPerDay = blocks.length >= 2
    ? Math.round((Math.max(...blocks) - Math.min(...blocks)) / 2)
    : Math.round(Math.abs(incomePerDay - expensesPerDay) * 0.25);

  return { incomePerDay, expensesPerDay, spreadPerDay, basedOnDays: days };
}

/** Próximas ocorrências das contas fixas até `until`, nos meses em que ainda não foram lançadas. */
function probableItems(entries: readonly CategorizedEntry[], patterns: readonly RecurringPattern[], today: IsoDate, until: IsoDate): ForecastItem[] {
  const launched = new Set(entries.map((e) => `${keyOf(e.type, e.category)}@${monthOf(e.date)}`));
  const items: ForecastItem[] = [];
  for (const p of patterns) {
    // Parada há mais de um mês: não conta mais como fixa
    if (p.lastMonth < shiftMonth(monthOf(today), -1)) continue;
    for (let m = monthOf(today); m <= monthOf(until); m = shiftMonth(m, 1)) {
      const date = sameDayIn(m, p.day);
      if (date <= today || date > until || launched.has(`${keyOf(p.type, p.category)}@${m}`)) continue;
      items.push({ date, type: p.type, category: p.category, account: p.account, paymentMethod: p.paymentMethod, amount: p.amount, certainty: 'probable', overdue: false });
    }
  }
  return items;
}

const signed = (i: Pick<ForecastItem, 'type' | 'amount'>) => (i.type === 'INCOME' ? i.amount : -i.amount);

/** Quanto a previsão teria acertado no último mês fechado (feita só com o que se sabia no começo dele). */
function accuracyOf(entries: readonly CategorizedEntry[], today: IsoDate): Accuracy | null {
  const month = shiftMonth(monthOf(today), -1);
  const cutoff = addDays(firstDayOf(month), -1);
  const known = entries.filter((e) => e.date <= cutoff);
  const patterns = detectRecurring(known, ['INCOME', 'EXPENSE']);
  const fixed = new Set(patterns.map((p) => keyOf(p.type, p.category)));
  const estimate = estimateOf(known, cutoff, fixed);
  if (!estimate) return null;

  const days = diffInDays(firstDayOf(month), lastDayOf(month)) + 1;
  const fixedNet = sum(patterns.filter((p) => p.lastMonth >= shiftMonth(month, -1)).map((p) => (p.type === 'INCOME' ? p.amount : -p.amount)));
  const predicted = fixedNet + (estimate.incomePerDay - estimate.expensesPerDay) * days;
  const real = periodTotals(entries, firstDayOf(month), lastDayOf(month));
  const actual = real.income - real.expenses;
  const scale = Math.max(Math.abs(actual), real.income, 1);
  return { month, predicted, actual, percent: Math.round(Math.max(0, 100 - (Math.abs(predicted - actual) / scale) * 100)) };
}

export interface ForecastOptions {
  /** Teto anual do MEI; sem ele, não avisa sobre o limite */
  meiLimit?: Cents;
}

export function forecast(entries: readonly CategorizedEntry[], today: IsoDate, horizon: Horizon, options: ForecastOptions = {}): Forecast {
  const until = addDays(today, horizon);
  const tomorrow = addDays(today, 1);
  const balance = balanceAt(entries, today);

  const patterns = detectRecurring(entries, ['INCOME', 'EXPENSE']);
  const fixed = new Set(patterns.map((p) => keyOf(p.type, p.category)));
  const estimate = estimateOf(entries, today, fixed);

  const confirmed: ForecastItem[] = entries
    .filter((e) => e.status === 'PENDING' && e.date <= until)
    .map((e) => ({
      date: e.date, type: e.type, category: e.category.trim(), account: e.account, paymentMethod: e.paymentMethod,
      amount: e.amountCents, certainty: 'confirmed' as const, overdue: e.date <= today,
    }));
  const items = [...confirmed, ...probableItems(entries, patterns, today, until)]
    .sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount);

  // Dia a dia: atrasadas entram amanhã
  const byDay = new Map<IsoDate, ForecastItem[]>();
  for (const i of items) {
    const day = i.overdue ? tomorrow : i.date;
    byDay.set(day, [...(byDay.get(day) ?? []), i]);
  }
  const perDay = estimate ? estimate.incomePerDay - estimate.expensesPerDay : 0;
  const days: ForecastDay[] = [];
  let running = balance;
  for (let n = 1; n <= horizon; n++) {
    const date = addDays(today, n);
    const list = byDay.get(date) ?? [];
    const income = sum(list.filter((i) => i.type === 'INCOME').map((i) => i.amount)) + (estimate?.incomePerDay ?? 0);
    const expenses = sum(list.filter((i) => i.type !== 'INCOME').map((i) => i.amount)) + (estimate?.expensesPerDay ?? 0);
    running += sum(list.map(signed)) + perDay;
    const spread = (estimate?.spreadPerDay ?? 0) * n;
    days.push({ date, income, expenses, balance: running, low: running - spread, high: running + spread });
  }

  const totalsOf = (type: 'INCOME' | 'OUT'): CertaintyTotals => {
    const match = (i: ForecastItem) => (type === 'INCOME' ? i.type === 'INCOME' : i.type !== 'INCOME');
    const c = sum(items.filter((i) => match(i) && i.certainty === 'confirmed').map((i) => i.amount));
    const p = sum(items.filter((i) => match(i) && i.certainty === 'probable').map((i) => i.amount));
    const e = (type === 'INCOME' ? estimate?.incomePerDay ?? 0 : estimate?.expensesPerDay ?? 0) * horizon;
    return { confirmed: c, probable: p, estimated: e, total: c + p + e };
  };
  const income = totalsOf('INCOME');
  const expenses = totalsOf('OUT');
  const known = income.confirmed + income.probable + expenses.confirmed + expenses.probable;
  const moved = known + income.estimated + expenses.estimated;

  const lowestDay = days.reduce((low, d) => (d.balance < low.balance ? d : low), { date: today, balance });

  return {
    today,
    horizon,
    until,
    balance,
    endBalance: days.at(-1)?.balance ?? balance,
    income,
    expenses,
    lowest: { date: lowestDay.date, balance: lowestDay.balance },
    confidence: moved === 0 ? 100 : Math.round((known / moved) * 100),
    estimate: estimate && { incomePerDay: estimate.incomePerDay, expensesPerDay: estimate.expensesPerDay, basedOnDays: estimate.basedOnDays },
    history: Array.from({ length: HISTORY_DAYS }, (_, i) => {
      const date = addDays(today, i - (HISTORY_DAYS - 1));
      return { date, balance: balanceAt(entries, date) };
    }),
    days,
    items,
    alerts: alertsOf({ entries, today, balance, days, items, expensesPerDay: estimate?.expensesPerDay ?? 0, patterns, meiLimit: options.meiLimit }),
    accuracy: accuracyOf(entries, today),
  };
}

interface AlertInput {
  entries: readonly CategorizedEntry[];
  today: IsoDate;
  balance: Cents;
  days: readonly ForecastDay[];
  items: readonly ForecastItem[];
  expensesPerDay: Cents;
  patterns: readonly RecurringPattern[];
  meiLimit?: Cents;
}

/** Avisos, do mais grave para o menos, cada um já dizendo o que fazer */
function alertsOf({ entries, today, days, items, expensesPerDay, patterns, meiLimit }: AlertInput): ForecastAlert[] {
  const alerts: ForecastAlert[] = [];

  const late = items.filter((i) => i.overdue);
  if (late.length > 0) {
    const out = sum(late.filter((i) => i.type !== 'INCOME').map((i) => i.amount));
    const inc = sum(late.filter((i) => i.type === 'INCOME').map((i) => i.amount));
    alerts.push({
      kind: 'overdue',
      tone: 'bad',
      date: null,
      title: `${late.length} ${late.length === 1 ? 'pendência atrasada' : 'pendências atrasadas'}`,
      detail: [out > 0 && `${money(out)} para pagar`, inc > 0 && `${money(inc)} para receber`].filter(Boolean).join(' e ') + '. Marque o que já foi feito ou mude a data.',
    });
  }

  const negative = days.find((d) => d.balance < 0);
  if (negative) {
    // A maior saída na semana que leva ao negativo: é a candidata a mudar de data
    const from = addDays(negative.date, -6);
    const biggest = items
      .filter((i) => i.type !== 'INCOME' && !i.overdue && i.date >= from && i.date <= negative.date)
      .sort((a, b) => b.amount - a.amount)[0];
    alerts.push({
      kind: 'negative',
      tone: 'bad',
      date: negative.date,
      title: `Saldo fica negativo em ${shortDate(negative.date)}`,
      detail: biggest
        ? `Faltam ${money(-negative.balance)}. ${biggest.category} (${money(biggest.amount)}, dia ${Number(biggest.date.slice(8, 10))}) é a maior saída perto desse dia: mudar a data dela ou antecipar um recebimento resolve.`
        : `Faltam ${money(-negative.balance)}. Antecipar um recebimento ou adiar uma conta resolve.`,
    });
  } else {
    // Abaixo de um mês de custos (dia a dia + contas fixas de saída)
    const monthlyCost = expensesPerDay * 30 + sum(patterns.filter((p) => p.type === 'EXPENSE').map((p) => p.amount));
    const lowest = days.reduce<ForecastDay | null>((low, d) => (low === null || d.balance < low.balance ? d : low), null);
    if (lowest && monthlyCost > 0 && lowest.balance < monthlyCost) {
      alerts.push({
        kind: 'low',
        tone: 'warn',
        date: lowest.date,
        title: `Saldo mais baixo: ${money(lowest.balance)} em ${shortDate(lowest.date)}`,
        detail: `Fica abaixo de um mês de custos (${money(monthlyCost)}). Vale segurar gastos que dão para esperar.`,
      });
    }
  }

  if (meiLimit) {
    // Faturamento do ano até hoje + o que a previsão diz que ainda entra no ano
    let revenue = periodTotals(entries, startOfYear(today), today).income;
    if (revenue > meiLimit) {
      alerts.push({
        kind: 'mei',
        tone: 'bad',
        date: null,
        title: 'Limite do MEI já passou',
        detail: `O faturamento do ano já está em ${money(revenue)}, acima de ${money(meiLimit)}. Fale com seu contador sobre o desenquadramento.`,
      });
      return alerts;
    }
    for (const d of days) {
      if (d.date.slice(0, 4) !== today.slice(0, 4)) break;
      revenue += d.income;
      if (revenue > meiLimit) {
        alerts.push({
          kind: 'mei',
          tone: 'warn',
          date: d.date,
          title: `Limite do MEI estoura em ${monthName(monthOf(d.date))}`,
          detail: `Neste ritmo, o faturamento do ano passa de ${money(meiLimit)} por volta de ${shortDate(d.date)}. Converse com seu contador antes.`,
        });
        break;
      }
    }
  }

  return alerts;
}
