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
  /** Cliente ou fornecedor; vazio = nenhum */
  contact: string;
  description: string;
}

interface Grupo {
  count: number;
  total: number;
}

/** Cards que a IA traz para a tela; os números vêm da API (centavos) */
export type CartaoTela =
  | { kind: 'balance'; balance: number; monthChange: number }
  | { kind: 'month_result'; month: string; income: number; expenses: number; result: number; marginPercent: number | null }
  | { kind: 'top_expenses'; month: string; total: number; categories: { category: string; amount: number }[] }
  | { kind: 'cash_forecast'; endBalance: number; lowest: { date: string; balance: number }; series: { date: string; balance: number }[] }
  | { kind: 'pending'; overdue: Grupo; next7Days: Grupo; items: { type: TransactionType; category: string; amount: number; date: string }[] }
  | { kind: 'suggestions'; items: { tone: 'bad' | 'warn' | 'good'; title: string; detail: string }[] };

/** Conta pendente que a IA quer marcar como paga, adiar ou cobrar */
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
  | { type: 'show'; cards: CartaoTela[] };

export interface MensagemAssistente {
  role: 'user' | 'assistant';
  text: string;
}

export interface RespostaAssistente {
  reply: string;
  actions: AcaoAssistente[];
  /** Conversa em que a troca ficou salva (nova ou a que continuou) */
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
  /** Há voz realista no servidor (ElevenLabs ou Gemini); sem ela, a tela usa a do navegador */
  voice?: boolean;
  /** Voz ao vivo (Gemini Live): conversa sem esperar a frase acabar */
  live?: boolean;
  /** Frases curtas para quando a resposta demora ("Hum, deixa eu ver.") */
  fillers?: string[];
  /** Como ela chama a pessoa (apelido da conta) */
  name?: string;
  /** Como a pessoa chama a IA ("Mi"); vazio = Mintyo */
  assistantName?: string | null;
}

/** O que a IA sabe sobre a pessoa (GET /assistant/memory) */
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

// Na demonstração não há IA (ela fala com a API de verdade, que a demo não usa).
export const statusAssistente = (): Promise<StatusAssistente> =>
  demoAtiva() ? Promise.resolve({ enabled: false, voice: false }) : api<StatusAssistente>('/assistant/status');

/** Áudio da fala (voz realista do servidor). */
export const sintetizarFala = (text: string, signal?: AbortSignal) =>
  apiArquivo('/assistant/speech', { method: 'POST', body: { text: text.slice(0, 600) }, signal });

/** Voz ao vivo: chave de uso único para a tela conectar direto no provedor */
export const iniciarAoVivo = (page?: PaginaAssistente, signal?: AbortSignal) =>
  api<{ token: string; url: string; setup: unknown }>('/assistant/live', { method: 'POST', body: { page }, signal });

/** Ferramenta que a IA da voz ao vivo pediu: roda na API com o usuário do login */
export const rodarFerramenta = (name: string, args: Record<string, unknown> | undefined, signal?: AbortSignal) =>
  api<{ value: unknown; action?: AcaoAssistente }>('/assistant/tool', { method: 'POST', body: { name, args }, signal });

/** Guarda uma troca da voz ao vivo no histórico */
export const salvarTroca = (question: string, reply: string, conversationId?: string) =>
  api<{ conversationId: string }>('/assistant/turn', { method: 'POST', body: { question: question.slice(0, 2000), reply: reply.slice(0, 4000), conversationId } });

const SO_COM_CONTA: RespostaAssistente = { reply: 'Na demonstração eu ainda não converso. Crie sua conta para falar comigo com os seus números.', actions: [] };

export const conversar = (messages: MensagemAssistente[], page?: PaginaAssistente, signal?: AbortSignal, conversationId?: string) =>
  demoAtiva()
    ? Promise.resolve(SO_COM_CONTA)
    : api<RespostaAssistente>('/assistant/chat', { method: 'POST', body: { messages, page, conversationId }, signal });
