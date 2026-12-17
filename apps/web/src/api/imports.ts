import { api } from './client';
import type { TransactionType } from './types';

export const OFX_LIMITE_BYTES = 2 * 1024 * 1024;

export interface ItemExtrato {
  externalId: string;
  date: string;
  type: TransactionType;
  amountCents: number;
  description: string;
  status: 'new' | 'imported' | 'possible_duplicate';
  matchId: string | null;
}

export interface PreviaExtrato {
  fileHash: string;
  warning: string | null;
  ignored: number;
  items: ItemExtrato[];
}

export interface ArquivoExtrato {
  accountId: string;
  file: string;
}

export const previewStatement = (body: ArquivoExtrato, signal?: AbortSignal) => api<PreviaExtrato>('/imports/ofx/preview', { method: 'POST', body, signal });

export const importStatement = (body: ArquivoExtrato & { fileHash: string; skip: string[]; include: string[] }) =>
  api<{ imported: number }>('/imports/ofx', { method: 'POST', body });

export async function paraBase64(arquivo: Blob): Promise<string> {
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  let binario = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binario);
}
