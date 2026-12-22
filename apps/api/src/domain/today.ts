import { spokenDate } from './bills.js';
import { addDays, diffInDays, startOfMonth, type IsoDate } from './dates.js';
import type { Cents } from './money.js';
import { balanceAt, type LedgerEntry } from './overview.js';
import { monthOf, shiftMonth, type IsoMonth } from './result.js';

export interface TodayEntry extends LedgerEntry {
  id: string;
  category: string;
  contact?: string | null;
  description?: string | null;
  completedOn?: IsoDate | null;
  chargedOn?: IsoDate | null;
}

export type ActionKind = 'cash_gap' | 'charge_overdue' | 'pay_overdue' | 'pay_soon' | 'charge_soon' | 'price_up' | 'expense_up' | 'fees' | 'double_charge';
export type ActionTarget = 'charge' | 'receivable' | 'payable' | 'cash' | 'statement';

export interface ActionItem {
  id: string;
  name: string;
  contact: string | null;
  category: string;
  description: string | null;
  amount: Cents;
  date: IsoDate;
  chargedOn: IsoDate | null;
}

export interface TodayAction {
  kind: ActionKind;
  tone: 'bad' | 'warn' | 'good';
  title: string;
  why: string;
  todo: string;
  amount: Cents;
  target: ActionTarget;
  items: ActionItem[];
}

export interface TodayBoard {
  today: IsoDate;
  balance: Cents;
  verdict: { tone: 'good' | 'warn' | 'bad'; title: string; detail: string };
  /** Recebido este mês depois de a Mintyo cobrar */
  recovered: { month: Cents; count: number; charging: Cents };
  actions: TodayAction[];
}

const real = (cents: Cents) =>
  `R$ ${(Math.abs(cents) / 100).toLocaleString('pt-BR', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const sum = (items: readonly { amountCents: Cents }[]) => items.reduce((t, e) => t + e.amountCents, 0);
const nameOf = (e: TodayEntry) => e.contact?.trim() || e.category;
const byAmount = <T extends { amountCents: Cents }>(a: T, b: T) => b.amountCents - a.amountCents;
const item = (e: TodayEntry): ActionItem => ({
  id: e.id, name: nameOf(e), contact: e.contact?.trim() || null, category: e.category, description: e.description?.trim() || null,   amount: e.amountCents, date: e.date, chargedOn: e.chargedOn ?? null,
});
const FEES = /juros|multa|tarifa|iof|encargo|mora/i;
const SPIKE_RATIO = 1.3;
const SPIKE_MIN = 30_000;
const PRICE_RATIO = 1.08;
const PRICE_MIN = 5_000;
const DOUBLE_MIN = 5_000;
const DOUBLE_WINDOW_DAYS = 3;
const DOUBLE_LOOKBACK_DAYS = 45;

function names(list: readonly TodayEntry[], max = 2) {
  const unique = [...new Set(list.map(nameOf))];
  return unique.length <= max ? unique.join(' e ') : `${unique.slice(0, max).join(', ')} e mais ${unique.length - max}`;
}

/** Média mensal das saídas pagas nos 3 meses fechados antes deste */
function monthlyCost(entries: readonly TodayEntry[], month: IsoMonth): Cents {
  const from = shiftMonth(month, -3);
  const paid = entries.filter((e) => e.type === 'EXPENSE' && !e.transfer && e.status === 'COMPLETED' && monthOf(e.date) >= from && monthOf(e.date) < month);
  return Math.round(sum(paid) / 3);
}

function cashGap(entries: readonly TodayEntry[], today: IsoDate, lowest: { date: IsoDate; balance: Cents }): TodayAction | null {
  if (lowest.balance >= 0) return null;
  const gap = -lowest.balance;
  const before = (e: TodayEntry) => e.status === 'PENDING' && e.date <= lowest.date;
  const outs = entries.filter((e) => e.type === 'EXPENSE' && before(e)).sort(byAmount);
  const late = entries.filter((e) => e.type === 'INCOME' && e.status === 'PENDING' && e.date < today);
  const lateTotal = sum(late);
  // O plano: primeiro cobrar o que já venceu; o que faltar, adiar as maiores saídas para depois do aperto
  const steps: string[] = [];
  if (lateTotal) steps.push(`cobrar os atrasados (${real(Math.min(lateTotal, gap))})`);
  let missing = gap - lateTotal;
  const postpone: TodayEntry[] = [];
  for (const e of outs) {
    if (missing <= 0) break;
    postpone.push(e);
    missing -= e.amountCents;
  }
  if (postpone.length) steps.push(`adiar ${names(postpone)} para depois de ${spokenDate(lowest.date)}`);
  return {
    kind: 'cash_gap',
    tone: 'bad',
    title: `Dia ${spokenDate(lowest.date)} vai faltar ${real(gap)}`,
    why: outs.length
      ? `Antes disso saem ${real(sum(outs))}, principalmente ${names(outs)}, e o que entra não cobre.`
      : 'As saídas do dia a dia passam o que entra até lá.',
    todo: steps.length ? `Para não ficar no vermelho: ${steps.join(' e ')}.` : 'Antecipe uma venda ou segure gastos até lá.',
    amount: gap,
    target: lateTotal ? 'charge' : 'payable',
    items: (lateTotal ? late : postpone).map(item),
  };
}

function overdueCharges(entries: readonly TodayEntry[], today: IsoDate): TodayAction | null {
  const late = entries.filter((e) => e.type === 'INCOME' && e.status === 'PENDING' && e.date < today).sort(byAmount);
  if (!late.length) return null;
  const oldest = Math.max(...late.map((e) => diffInDays(e.date, today)));
  const charged = late.filter((e) => e.chargedOn);
  const total = sum(late);
  return {
    kind: 'charge_overdue',
    tone: 'bad',
    title: late.length === 1 ? `${nameOf(late[0])} te deve ${real(total)}` : `${real(total)} parados com ${plural(new Set(late.map(nameOf)).size, 'cliente', 'clientes')}`,
    why: `Venceu há ${plural(oldest, 'dia', 'dias')}. Quanto mais o atraso dura, menor a chance de receber, e esse dinheiro já devia estar no seu caixa.`,
    todo: charged.length === late.length
      ? 'Já foi cobrado. Cobre de novo hoje e, se não pagar em 3 dias, proponha parcelar.'
      : 'Cobre agora: a mensagem já está pronta, é só mandar.',
    amount: total,
    target: 'charge',
    items: late.map(item),
  };
}

function dueSoonCharges(entries: readonly TodayEntry[], today: IsoDate): TodayAction | null {
  const soon = entries.filter((e) => e.type === 'INCOME' && e.status === 'PENDING' && e.date >= today && e.date <= addDays(today, 3) && !e.chargedOn);
  if (!soon.length) return null;
  return {
    kind: 'charge_soon',
    tone: 'warn',
    title: `${real(sum(soon))} vencem até ${spokenDate(addDays(today, 3))}`,
    why: `${names(soon)} ${soon.length === 1 ? 'paga' : 'pagam'} nos próximos dias. Um lembrete antes do vencimento evita o atraso.`,
    todo: 'Mande o lembrete hoje: é educado e já vai com o valor e a data.',
    amount: sum(soon),
    target: 'charge',
    items: soon.sort(byAmount).map(item),
  };
}

function payables(entries: readonly TodayEntry[], today: IsoDate): TodayAction[] {
  const pending = entries.filter((e) => e.type === 'EXPENSE' && e.status === 'PENDING');
  const late = pending.filter((e) => e.date < today).sort(byAmount);
  const soon = pending.filter((e) => e.date >= today && e.date <= addDays(today, 3)).sort(byAmount);
  const actions: TodayAction[] = [];
  if (late.length) {
    actions.push({
      kind: 'pay_overdue',
      tone: 'bad',
      title: `${real(sum(late))} em contas atrasadas`,
      why: `${names(late)} já ${late.length === 1 ? 'venceu' : 'venceram'}. Boleto atrasado costuma cobrar multa de 2% e juros todo dia.`,
      todo: 'Pague hoje o que puder. O que não der, negocie uma nova data antes que a multa cresça.',
      amount: sum(late),
      target: 'payable',
      items: late.map(item),
    });
  }
  if (soon.length) {
    actions.push({
      kind: 'pay_soon',
      tone: 'warn',
      title: `${plural(soon.length, 'conta vence', 'contas vencem')} até ${spokenDate(addDays(today, 3))}`,
      why: `${names(soon)}: ${real(sum(soon))}. Pagar no dia evita multa e juros.`,
      todo: 'Deixe agendado no banco hoje e marque como pago aqui quando sair.',
      amount: sum(soon),
      target: 'payable',
      items: soon.map(item),
    });
  }
  return actions;
}

function priceUps(entries: readonly TodayEntry[], month: IsoMonth): TodayAction[] {
  const paid = entries.filter((e) => e.type === 'EXPENSE' && !e.transfer && e.status === 'COMPLETED' && monthOf(e.date) >= shiftMonth(month, -2));
  const groups = new Map<string, TodayEntry[]>();
  for (const e of paid) {
    const key = nameOf(e).toLocaleLowerCase('pt-BR');
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  const actions: TodayAction[] = [];
  for (const list of groups.values()) {
    const byMonth = new Map<IsoMonth, Cents>();
    for (const e of list) byMonth.set(monthOf(e.date), (byMonth.get(monthOf(e.date)) ?? 0) + e.amountCents);
    const months = [...byMonth.keys()].sort();
    if (months.length < 2 || list.length !== months.length) continue;
    const [prev, last] = months.slice(-2);
    const before = byMonth.get(prev)!, now = byMonth.get(last)!;
    if (now < before * PRICE_RATIO || now - before < PRICE_MIN) continue;
    const name = nameOf(list[0]);
    actions.push({
      kind: 'price_up',
      tone: 'warn',
      title: `${name} ficou ${Math.round((now / before - 1) * 100)}% mais caro`,
      why: `Era ${real(before)} e passou para ${real(now)}. Se continuar assim, são ${real((now - before) * 12)} a mais em um ano.`,
      todo: 'Peça a revisão do valor ou cote com outro fornecedor antes da próxima conta.',
      amount: (now - before) * 12,
      target: 'statement',
      items: [],
    });
  }
  return actions;
}

function expenseSpikes(entries: readonly TodayEntry[], month: IsoMonth): TodayAction[] {
  const paid = entries.filter((e) => e.type === 'EXPENSE' && !e.transfer && e.status === 'COMPLETED');
  const totals = new Map<string, { name: string; now: Cents; past: Cents; top: TodayEntry | null }>();
  for (const e of paid) {
    const m = monthOf(e.date);
    const inPast = m >= shiftMonth(month, -3) && m < month;
    if (m !== month && !inPast) continue;
    const key = e.category.toLocaleLowerCase('pt-BR');
    const t = totals.get(key) ?? { name: e.category, now: 0, past: 0, top: null };
    if (m === month) {
      t.now += e.amountCents;
      if (!t.top || e.amountCents > t.top.amountCents) t.top = e;
    } else t.past += e.amountCents;
    totals.set(key, t);
  }
  const actions: TodayAction[] = [];
  for (const t of totals.values()) {
    const average = Math.round(t.past / 3);
    if (!average || t.now < average * SPIKE_RATIO || t.now - average < SPIKE_MIN) continue;
    actions.push({
      kind: 'expense_up',
      tone: 'warn',
      title: `${t.name}: ${real(t.now - average)} acima do normal`,
      why: `Você costuma gastar ${real(average)} por mês com isso e este mês já foram ${real(t.now)}${t.top ? `. O maior foi ${nameOf(t.top)}, ${real(t.top.amountCents)}` : ''}.`,
      todo: 'Veja se foi algo pontual. Se não foi, corte ou renegocie: é dinheiro que sai todo mês.',
      amount: t.now - average,
      target: 'statement',
      items: [],
    });
  }
  return actions;
}

function fees(entries: readonly TodayEntry[], today: IsoDate): TodayAction | null {
  const since = addDays(today, -90);
  const lost = entries.filter((e) => e.type === 'EXPENSE' && !e.transfer && e.status === 'COMPLETED' && e.date >= since && FEES.test(`${e.category} ${e.description ?? ''}`));
  if (sum(lost) < 5_000) return null;
  return {
    kind: 'fees',
    tone: 'warn',
    title: `${real(sum(lost))} perdidos em juros e tarifas`,
    why: 'Nos últimos 3 meses. É dinheiro que sai sem comprar nada.',
    todo: 'Pague as contas no dia (a Mintyo avisa 3 dias antes) e compare as tarifas do seu banco: há contas PJ sem mensalidade.',
    amount: sum(lost),
    target: 'statement',
    items: [],
  };
}

/** Dois pagamentos iguais ao mesmo fornecedor em poucos dias: provável cobrança em dobro */
function doubleCharges(entries: readonly TodayEntry[], today: IsoDate): TodayAction | null {
  const since = addDays(today, -DOUBLE_LOOKBACK_DAYS);
  const paid = entries
    .filter((e) => e.type === 'EXPENSE' && !e.transfer && e.status === 'COMPLETED' && e.date >= since && e.amountCents >= DOUBLE_MIN)
    .sort((a, b) => a.date.localeCompare(b.date));
  const seen = new Map<string, TodayEntry>();
  const repeats: { first: TodayEntry; second: TodayEntry }[] = [];
  for (const e of paid) {
    const key = `${nameOf(e).toLocaleLowerCase('pt-BR')}|${e.amountCents}`;
    const first = seen.get(key);
    if (first && diffInDays(first.date, e.date) <= DOUBLE_WINDOW_DAYS) {
      repeats.push({ first, second: e });
      seen.delete(key);
    } else seen.set(key, e);
  }
  if (!repeats.length) return null;
  const extra = sum(repeats.map((r) => r.second));
  const [top] = [...repeats].sort((a, b) => b.second.amountCents - a.second.amountCents);
  return {
    kind: 'double_charge',
    tone: 'warn',
    title: repeats.length === 1
      ? `${nameOf(top.second)} pode ter cobrado ${real(top.second.amountCents)} em dobro`
      : `${real(extra)} em possíveis cobranças em dobro`,
    why: repeats.length === 1
      ? `Dois pagamentos iguais de ${real(top.second.amountCents)}, em ${spokenDate(top.first.date)} e ${spokenDate(top.second.date)}.`
      : `${names(repeats.map((r) => r.second))} receberam dois pagamentos iguais em poucos dias.`,
    todo: 'Confira com o fornecedor hoje e peça o estorno do segundo pagamento.',
    amount: extra,
    target: 'statement',
    items: [],
  };
}

const RANK: Record<ActionKind, number> = { cash_gap: 0, charge_overdue: 1, pay_overdue: 2, charge_soon: 3, pay_soon: 4, price_up: 5, expense_up: 6, fees: 7, double_charge: 4 };

export function todayBoard(entries: readonly TodayEntry[], today: IsoDate, lowest: { date: IsoDate; balance: Cents }): TodayBoard {
  const month = monthOf(today);
  const balance = balanceAt(entries, today);
  const gap = cashGap(entries, today, lowest);
  const actions = [
    gap,
    overdueCharges(entries, today),
    ...payables(entries, today),
    doubleCharges(entries, today),
    dueSoonCharges(entries, today),
    ...priceUps(entries, month),
    ...expenseSpikes(entries, month),
    fees(entries, today),
  ]
    .filter((a): a is TodayAction => a !== null)
    .sort((a, b) => (a.tone === 'bad') !== (b.tone === 'bad') ? (a.tone === 'bad' ? -1 : 1) : b.amount - a.amount || RANK[a.kind] - RANK[b.kind]);

  const recoveredEntries = entries.filter(
    (e) => e.type === 'INCOME' && e.status === 'COMPLETED' && e.chargedOn && e.completedOn && e.completedOn >= startOfMonth(today) && e.chargedOn <= e.completedOn,
  );
  const charging = sum(entries.filter((e) => e.type === 'INCOME' && e.status === 'PENDING' && e.chargedOn));

  const cost = monthlyCost(entries, month);
  const months = cost > 0 ? balance / cost : null;
  const late = sum(entries.filter((e) => e.type === 'INCOME' && e.status === 'PENDING' && e.date < today));
  const verdict: TodayBoard['verdict'] = gap
    ? { tone: 'bad', title: gap.title, detail: gap.todo }
    : balance < 0
      ? { tone: 'bad', title: `Seu caixa está negativo em ${real(balance)}`, detail: 'Cobre os atrasados e segure o que puder esperar.' }
      : late
        ? { tone: 'warn', title: `Você tem ${real(late)} para receber atrasado`, detail: 'O caixa está bem, mas esse dinheiro devia estar com você.' }
        : {
            tone: 'good',
            title: 'Seu caixa está bem',
            detail: months !== null && months >= 0.5
              ? `Ele aguenta ${months >= 2 ? `${Math.floor(months)} meses` : months >= 1 ? '1 mês' : 'algumas semanas'} sem vender nada.`
              : 'Nada atrasado e nada faltando nos próximos 30 dias.',
          };

  return {
    today,
    balance,
    verdict,
    recovered: { month: sum(recoveredEntries), count: recoveredEntries.length, charging },
    actions,
  };
}
