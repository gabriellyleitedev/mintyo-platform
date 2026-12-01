// Formato das respostas da API (apps/api). Valores em centavos; datas "AAAA-MM-DD".

export type TransactionType = 'INCOME' | 'EXPENSE' | 'INVESTMENT';
export type TransactionStatus = 'COMPLETED' | 'PENDING';
export type PaymentMethod = 'PIX' | 'DEBIT' | 'CREDIT' | 'CASH';
export type AccountKind = 'BANK' | 'CASH';
/** Quem criou o lançamento: a pessoa ou a IA (depois do "Confirmar") */
export type TransactionOrigin = 'MANUAL' | 'ASSISTANT';

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
}

/** Cliente ou fornecedor: só o nome */
export interface Contact {
  id: string;
  name: string;
}

export interface Category {
  id: string;
  type: TransactionType;
  name: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  status: TransactionStatus;
  amountCents: number;
  date: string;
  paymentMethod: PaymentMethod;
  description: string | null;
  origin: TransactionOrigin;
  account: { id: string; name: string };
  category: { id: string; name: string };
  contact: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionPage {
  items: Transaction[];
  total: number;
  page: number;
  pageSize: number;
}

export interface TransactionInput {
  type: TransactionType;
  status: TransactionStatus;
  amountCents: number;
  date: string;
  paymentMethod: PaymentMethod;
  accountId: string;
  categoryId: string;
  /** null tira o contato */
  contactId?: string | null;
  description?: string;
  origin?: TransactionOrigin;
}

export interface BalancePoint {
  date: string;
  balance: number;
  movement: number;
}

export interface PendingGroup {
  items: Transaction[];
  total: number;
}

export interface Overview {
  date: string;
  hasTransactions: boolean;
  balance: number;
  monthChange: number;
  month: { income: number; expenses: number; investments: number; result: number };
  balanceSeries: BalancePoint[];
  pending: { overdue: PendingGroup; dueToday: PendingGroup; next7Days: PendingGroup };
  recent: Transaction[];
  /** A semana do dia pedido e a anterior (segunda a domingo) */
  week: { current: WeekSummary; previous: WeekSummary };
}

export interface WeekSummary {
  start: string;
  end: string;
  income: number;
  expenses: number;
  result: number;
  plannedIncome: number;
  plannedExpenses: number;
  days: { date: string; income: number; expenses: number; plannedIncome: number; plannedExpenses: number }[];
}

/** GET /dashboard/result: resultado do mês (DRE simples) */
export interface MonthResult {
  month: string;
  income: ResultSection;
  expenses: ResultSection;
  investments: number;
  result: number;
  marginPercent: number | null;
  previous: { month: string; income: number; expenses: number; result: number };
  change: { income: number | null; expenses: number | null };
  /** Entradas pagas por dia da semana: weekday 0 = domingo */
  byWeekday: { weekday: number; income: number; count: number }[];
  /** Entradas pagas por forma de pagamento × semana do mês (dias 1–7, 8–14, 15–21, 22–28, 29+) */
  paymentHeatmap: { method: PaymentMethod; weeks: number[]; total: number }[];
  insights: {
    tone: 'good' | 'bad' | 'neutral';
    kind: 'change' | 'biggest-expense' | 'best-day' | 'break-even';
    title: string;
    detail: string;
  }[];
  currentMonth: string;
  firstMonth: string | null;
}

/** GET /dashboard/forecast: fluxo de caixa projetado (saldo dia a dia até 30, 60, 90 ou 180 dias) */
export type Horizon = 30 | 60 | 90 | 180;
export type Certainty = 'confirmed' | 'probable';

export interface ForecastItem {
  date: string;
  type: TransactionType;
  category: string;
  account: string;
  paymentMethod: PaymentMethod;
  amount: number;
  certainty: Certainty;
  /** Pendência com data que já passou (no saldo, entra amanhã) */
  overdue: boolean;
}

export interface CertaintyTotals {
  confirmed: number;
  probable: number;
  estimated: number;
  total: number;
}

export interface Forecast {
  today: string;
  horizon: Horizon;
  until: string;
  balance: number;
  endBalance: number;
  income: CertaintyTotals;
  expenses: CertaintyTotals;
  lowest: { date: string; balance: number };
  /** Quanto do que se move é confirmado ou provável (0 a 100) */
  confidence: number;
  estimate: { incomePerDay: number; expensesPerDay: number; basedOnDays: number } | null;
  history: { date: string; balance: number }[];
  days: { date: string; income: number; expenses: number; balance: number; low: number; high: number }[];
  items: ForecastItem[];
  alerts: { kind: 'negative' | 'low' | 'overdue'; tone: 'bad' | 'warn'; date: string | null; title: string; detail: string }[];
  accuracy: { month: string; predicted: number; actual: number; percent: number } | null;
}

/** GET /dashboard/journey: evolução do saldo desde o primeiro lançamento (null sem lançamentos) */
export interface JourneyResponse {
  journey: Journey | null;
}

export interface JourneyMonth {
  month: string;
  income: number;
  expenses: number;
  investments: number;
  result: number;
  /** Saldo no fim do mês (no mês atual, o de hoje) */
  endBalance: number;
  closed: boolean;
  count: number;
  /** Até 3 categorias que mais mexeram no resultado contra o mês anterior; effect > 0 ajudou */
  drivers: { category: string; kind: 'income' | 'expense'; effect: number; now: number; before: number }[];
}

export type MilestoneKind = 'start' | 'first-positive' | 'reserve-1' | 'reserve-3' | 'reserve-6';

export interface Journey {
  today: string;
  start: string;
  days: number;
  startBalance: number;
  balance: number;
  growth: number;
  growthPercent: number | null;
  months: JourneyMonth[];
  milestones: { kind: MilestoneKind; reached: string | null; target: number | null }[];
  reserve: { monthlyCost: number; monthsCovered: number | null; next: { months: number; missing: number } | null };
  projection: { monthlyResult: number; points: { month: string; balance: number }[] } | null;
  /** Saídas que se repetem todo mês; date = a próxima */
  recurring: { category: string; account: string; paymentMethod: PaymentMethod; amount: number; date: string; months: number }[];
  achievements: {
    closedMonths: number;
    bestMonth: { month: string; result: number } | null;
    worstMonth: { month: string; result: number } | null;
    averageResult: number | null;
    streak: number;
    recordStreak: number;
    weeksWithEntries: number;
    totalWeeks: number;
  };
}

export interface ResultSection {
  total: number;
  byCategory: { category: string; amount: number }[];
}

export interface UsuarioSessao {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

export interface Sessao {
  accessToken: string;
  expiresIn: number;
  user: UsuarioSessao;
}

// Central da IA (GET /dashboard/ai-center)
export interface AiCenterDone {
  /** Lançamentos feitos pela IA nos últimos 30 dias */
  count: number;
  income: number;
  expenses: number;
  allTime: number;
  recent: { id: string; type: TransactionType; category: string; amount: number; date: string; createdOn: string }[];
}

export interface AiSuggestion {
  kind: 'cash-negative' | 'cash-low' | 'expense-up' | 'profit-down' | 'profit-up';
  tone: 'bad' | 'warn' | 'good';
  title: string;
  detail: string;
  /** Pergunta pronta para o "Perguntar à Mintyo" */
  question: string;
}

export interface AiApproval {
  id: string;
  kind: 'receive' | 'pay' | 'invest';
  category: string;
  account: string;
  amount: number;
  date: string;
  daysLate: number;
}

export interface AiCenter {
  today: string;
  done: AiCenterDone;
  suggestions: AiSuggestion[];
  approvals: AiApproval[];
}
