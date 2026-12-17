import { api } from './client';

export interface ContaDoBanco {
  name: string;
  kind: 'BANK' | 'CREDIT_CARD';
  isNew: boolean;
  balanceCents: number | null;
  upcoming: number;
  newEntries: number;
  alreadyImported: number;
  openingCents: number | null;
}

export const bancoKey = ['banco'] as const;

export const buscarStatusBanco = (signal?: AbortSignal) => api<{ connected: boolean }>('/bank/status', { signal });

export const previaDoBanco = (signal?: AbortSignal) => api<{ accounts: ContaDoBanco[] }>('/bank/preview', { method: 'POST', signal });

export const atualizarDoBanco = () => api<{ imported: number }>('/bank/sync', { method: 'POST' });
