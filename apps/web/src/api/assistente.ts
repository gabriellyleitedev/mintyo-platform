import { demoAtiva } from '@/demo/demo';
import { api, apiArquivo } from './client';
import type { PaymentMethod, TransactionType } from './types';

export type PaginaAssistente = 'overview' | 'new_transaction' | 'balance' | 'result' | 'forecast' | 'settings';

export interface RascunhoLancamento {
  type: TransactionType;
  status: 'COMPLETED' | 'PENDING';
  amountCents: number;
  date: string;
  paymentMethod: PaymentMethod;
  account: string;
  category: string;
  description: string;
}

export type AcaoAssistente =
  | { type: 'navigate'; page: PaginaAssistente; steps: string[] }
  | { type: 'confirm_transaction'; draft: RascunhoLancamento };

export interface MensagemAssistente {
  role: 'user' | 'assistant';
  text: string;
}

export interface RespostaAssistente {
  reply: string;
  actions: AcaoAssistente[];
}

export interface StatusAssistente {
  enabled: boolean;
  /** Há voz realista no servidor (ElevenLabs ou Gemini); sem ela, a tela usa a do navegador */
  voice?: boolean;
  /** Frases curtas para quando a resposta demora ("Hum, deixa eu ver.") */
  fillers?: string[];
}

// Na demonstração não há IA (ela fala com a API de verdade, que a demo não usa).
export const statusAssistente = (): Promise<StatusAssistente> =>
  demoAtiva() ? Promise.resolve({ enabled: false, voice: false }) : api<StatusAssistente>('/assistant/status');

/** Áudio da fala (voz realista do servidor). */
export const sintetizarFala = (text: string, signal?: AbortSignal) =>
  apiArquivo('/assistant/speech', { method: 'POST', body: { text: text.slice(0, 600) }, signal });

const SO_COM_CONTA: RespostaAssistente = { reply: 'Na demonstração eu ainda não converso. Crie sua conta para falar comigo com os seus números.', actions: [] };

export const conversar = (messages: MensagemAssistente[], page?: PaginaAssistente, signal?: AbortSignal) =>
  demoAtiva() ? Promise.resolve(SO_COM_CONTA) : api<RespostaAssistente>('/assistant/chat', { method: 'POST', body: { messages, page }, signal });
