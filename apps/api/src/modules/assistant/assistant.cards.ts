// Cards que a IA pode trazer para a tela durante a conversa. Ela só escolhe quais; os números vêm daqui.
import type { IsoDate } from '../../domain/dates.js';
import type { Cents } from '../../domain/money.js';
import type { IsoMonth } from '../../domain/result.js';
import type { DashboardService } from '../dashboard/dashboard.service.js';

export const CARD_KINDS = ['balance', 'month_result', 'top_expenses', 'cash_forecast', 'pending', 'suggestions'] as const;
export type CardKind = (typeof CARD_KINDS)[number];

export const MAX_CARDS = 4;
const TOP = 5;
const PENDING_ITEMS = 4;
const SUGGESTIONS = 3;
// Pontos do gráfico do caixa (um a cada 3 dias em 30 dias)
const FORECAST_STEP = 3;

interface Group {
  count: number;
  total: Cents;
}

export type ScreenCard =
  | { kind: 'balance'; balance: Cents; monthChange: Cents }
  | { kind: 'month_result'; month: IsoMonth; income: Cents; expenses: Cents; result: Cents; marginPercent: number | null }
  | { kind: 'top_expenses'; month: IsoMonth; total: Cents; categories: { category: string; amount: Cents }[] }
  | { kind: 'cash_forecast'; endBalance: Cents; lowest: { date: IsoDate; balance: Cents }; series: { date: IsoDate; balance: Cents }[] }
  | {
      kind: 'pending';
      overdue: Group;
      next7Days: Group;
      items: { type: 'INCOME' | 'EXPENSE' | 'INVESTMENT'; category: string; amount: Cents; date: IsoDate }[];
    }
  | { kind: 'suggestions'; items: { tone: 'bad' | 'warn' | 'good'; title: string; detail: string }[] };

const group = (g: { items: unknown[]; total: Cents }): Group => ({ count: g.items.length, total: g.total });

export async function buildCard(dashboard: DashboardService, userId: string, kind: CardKind, month?: IsoMonth): Promise<ScreenCard> {
  switch (kind) {
    case 'balance': {
      const o = await dashboard.overview(userId);
      return { kind, balance: o.balance, monthChange: o.monthChange };
    }
    case 'month_result': {
      const r = await dashboard.result(userId, month);
      return { kind, month: r.month, income: r.income.total, expenses: r.expenses.total, result: r.result, marginPercent: r.marginPercent };
    }
    case 'top_expenses': {
      const r = await dashboard.result(userId, month);
      return { kind, month: r.month, total: r.expenses.total, categories: r.expenses.byCategory.slice(0, TOP) };
    }
    case 'cash_forecast': {
      const f = await dashboard.forecast(userId, 30);
      const series = [{ date: f.today, balance: f.balance }, ...f.days.filter((_, i) => (i + 1) % FORECAST_STEP === 0).map((d) => ({ date: d.date, balance: d.balance }))];
      return { kind, endBalance: f.endBalance, lowest: f.lowest, series };
    }
    case 'pending': {
      const { pending } = await dashboard.overview(userId);
      const late = { items: [...pending.overdue.items, ...pending.dueToday.items], total: pending.overdue.total + pending.dueToday.total };
      return {
        kind,
        overdue: group(late),
        next7Days: group(pending.next7Days),
        items: [...late.items, ...pending.next7Days.items]
          .slice(0, PENDING_ITEMS)
          .map((t) => ({ type: t.type, category: t.category.name, amount: t.amountCents, date: t.date })),
      };
    }
    case 'suggestions': {
      const c = await dashboard.aiCenter(userId);
      return { kind, items: c.suggestions.slice(0, SUGGESTIONS).map(({ tone, title, detail }) => ({ tone, title, detail })) };
    }
  }
}
