import { demoAtiva } from '@/demo/demo';
import { api, apiArquivo } from './client';
import type { PaymentMethod, TransactionType } from './types';

export type PaginaAssistente = 'overview' | 'ai_center' | 'new_transaction' | 'bills' | 'balance' | 'result' | 'forecast' | 'settings';

export interface RascunhoLancamento {
  type: TransactionType;
  status: 'COMPLETED' | 'PENDING';
  amountCents: number;
  date: string;
  paymentMethod: PaymentMethod;
  account: string;
  category: string;
  contact: string;
  description: string;
}

interface Grupo {
  count: number;
  total: number;
}

export type CartaoTela =
  | { kind: 'balance'; balance: number; monthChange: number }
  | { kind: 'month_result'; month: string; income: number; expenses: number; result: number; marginPercent: number | null }
  | { kind: 'top_expenses'; month: string; total: number; categories: { category: string; amount: number }[] }
  | { kind: 'cash_forecast'; endBalance: number; lowest: { date: string; balance: number }; series: { date: string; balance: number }[] }
  | { kind: 'pending'; overdue: Grupo; next7Days: Grupo; items: { type: TransactionType; category: string; amount: number; date: string }[] }
  | { kind: 'suggestions'; items: { tone: 'bad' | 'warn' | 'good'; title: string; detail: string }[] }
  | { kind: 'links'; links: { title: string; url: string; host: string }[] };

export interface ContaIA {
  id: string;
  type: TransactionType;
  amountCents: number;
  date: string;
  category: string;
  account: string;
  contact: string;
  description: string;
}

export type AcaoAssistente =
  | { type: 'navigate'; page: PaginaAssistente; steps: string[] }
  | { type: 'confirm_transaction'; draft: RascunhoLancamento }
  | { type: 'confirm_settle'; bill: ContaIA }
  | { type: 'confirm_reschedule'; bill: ContaIA; date: string }
  | { type: 'charge_message'; bill: ContaIA; message: string }
  | { type: 'show'; cards: CartaoTela[] }
  | { type: 'theme'; theme: 'light' | 'dark' }
  | { type: 'present' };

export interface MensagemAssistente {
  role: 'user' | 'assistant';
  text: string;
}

export interface RespostaAssistente {
  reply: string;
  actions: AcaoAssistente[];
  conversationId?: string;
}

export interface ConversaResumo {
  id: string;
  title: string;
  updatedAt: string;
}

export interface Conversa {
  id: string;
  title: string;
  messages: { role: 'user' | 'assistant'; text: string; cards?: CartaoTela[] }[];
}

export const conversasKey = ['assistente', 'conversas'] as const;

export const listarConversas = (): Promise<ConversaResumo[]> => (demoAtiva() ? Promise.resolve([]) : api<ConversaResumo[]>('/assistant/conversations'));

export const buscarConversa = (id: string) => api<Conversa>(`/assistant/conversations/${id}`);

export const apagarConversa = (id: string) => api<void>(`/assistant/conversations/${id}`, { method: 'DELETE' });

export interface StatusAssistente {
  enabled: boolean;
  voice?: boolean;
  live?: boolean;
  fillers?: string[];
  name?: string;
  assistantName?: string | null;
}

export interface MemoriaAssistente {
  name: string;
  assistantName: string | null;
  memories: { id: string; content: string }[];
}

export const memoriaKey = ['assistente', 'memoria'] as const;

export const buscarMemoria = (): Promise<MemoriaAssistente> =>
  demoAtiva() ? Promise.resolve({ name: '', assistantName: null, memories: [] }) : api<MemoriaAssistente>('/assistant/memory');

export const esquecer = (id: string) => api<void>(`/assistant/memory/${id}`, { method: 'DELETE' });

export const esquecerTudo = () => api<void>('/assistant/memory', { method: 'DELETE' });

export const statusAssistente = (): Promise<StatusAssistente> =>
  api<StatusAssistente>('/assistant/status');

export const sintetizarFala = (text: string, signal?: AbortSignal) =>
  apiArquivo(demoAtiva() ? '/demo/assistant/speech' : '/assistant/speech', { method: 'POST', body: { text: text.slice(0, 600) }, signal });

export const iniciarAoVivo = (page?: PaginaAssistente, signal?: AbortSignal) =>
  api<{ token: string; url: string; setup: unknown }>('/assistant/live', { method: 'POST', body: { page }, signal });

export const rodarFerramenta = (name: string, args: Record<string, unknown> | undefined, signal?: AbortSignal) =>
  api<{ value: unknown; action?: AcaoAssistente }>('/assistant/tool', { method: 'POST', body: { name, args }, signal });

export const salvarTroca = (question: string, reply: string, conversationId?: string) =>
  api<{ conversationId: string }>('/assistant/turn', { method: 'POST', body: { question: question.slice(0, 2000), reply: reply.slice(0, 4000), conversationId } });

export const conversar = (messages: MensagemAssistente[], page?: PaginaAssistente, signal?: AbortSignal, conversationId?: string) =>
  demoAtiva()
    ? api<RespostaAssistente>('/demo/assistant/chat', { method: 'POST', body: { messages: messages.slice(-8).map((m) => ({ role: m.role, text: m.text.slice(0, 600) })) }, signal })
    : api<RespostaAssistente>('/assistant/chat', { method: 'POST', body: { messages, page, conversationId }, signal });
