// Formato das respostas da API (apps/api). Valores em centavos; datas "AAAA-MM-DD".

export type TransactionType = 'INCOME' | 'EXPENSE' | 'INVESTMENT';
export type TransactionStatus = 'COMPLETED' | 'PENDING';
export type PaymentMethod = 'PIX' | 'DEBIT' | 'CREDIT' | 'CASH';
export type AccountKind = 'BANK' | 'CASH';

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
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
  account: { id: string; name: string };
  category: { id: string; name: string };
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
  description?: string;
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
  meiLimit: { revenue: number; limit: number; percent: number; remaining: number };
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
