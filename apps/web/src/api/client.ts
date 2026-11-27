import { demoAtiva, pedirDemo } from '@/demo/demo';
import type { Sessao } from './types';

// Em desenvolvimento o Vite repassa /api para localhost:3000 (vite.config.ts).
const BASE_URL = import.meta.env.VITE_API_URL ?? '/api/v1';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type Query = Record<string, string | number | undefined>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
}

// A API grátis dorme sem uso e leva até 1 min para acordar; depois disso, desiste com uma mensagem clara.
const LIMITE_ESPERA = 90_000;

// O token de acesso vive só na memória: some ao fechar a aba e nenhum script lê do navegador.
let tokenDeAcesso: string | null = null;
let aoMudarSessao: (sessao: Sessao | null) => void = () => {};
let renovando: Promise<Sessao | null> | null = null;

export function definirSessao(sessao: Sessao | null) {
  tokenDeAcesso = sessao?.accessToken ?? null;
  aoMudarSessao(sessao);
}

export function observarSessao(callback: (sessao: Sessao | null) => void) {
  aoMudarSessao = callback;
}

function buildUrl(path: string, query?: Query): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) params.set(key, String(value));
  }
  const search = params.toString();
  return `${BASE_URL}${path}${search ? `?${search}` : ''}`;
}

// A API devolve { message } em todo erro; vira um ApiError com a mensagem pronta para mostrar.
async function errorFrom(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => null);
  const message = typeof body === 'object' && body !== null && 'message' in body ? body.message : null;
  const text = Array.isArray(message) ? message.join('. ') : typeof message === 'string' ? message : null;
  const padrao = response.status >= 500 ? 'O servidor não respondeu. Tente de novo em instantes.' : 'Não foi possível falar com o servidor';
  return new ApiError(response.status, text ?? padrao);
}

async function enviar(path: string, { method = 'GET', body, query, signal }: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (tokenDeAcesso) headers.Authorization = `Bearer ${tokenDeAcesso}`;
  try {
    return await fetch(buildUrl(path, query), {
      method,
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(LIMITE_ESPERA)]) : AbortSignal.timeout(LIMITE_ESPERA),
      credentials: 'include',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new ApiError(0, 'O servidor não respondeu a tempo. Tente de novo em instantes.');
    }
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'Sem conexão com o servidor. Confira sua internet.');
  }
}

const comTrava = <T>(tarefa: () => Promise<T>): Promise<T> =>
  'locks' in navigator ? navigator.locks.request('treeyo-sessao', tarefa) : tarefa();

// Só o 401 encerra a sessão: servidor dormindo, sem internet ou limite de pedidos lançam erro e dá para tentar de novo.
// Uma renovação por vez, também entre abas: o refresh token é trocado a cada uso e reusar um antigo derruba a sessão.
export function renovarSessao(): Promise<Sessao | null> {
  renovando ??= comTrava(async () => {
    const response = await enviar('/auth/refresh', { method: 'POST' });
    if (!response.ok && response.status !== 401) throw await errorFrom(response);
    const sessao = response.ok ? ((await response.json()) as Sessao) : null;
    // Abriu a demonstração enquanto isso: a renovação não toma o lugar dela
    if (!demoAtiva()) definirSessao(sessao);
    return sessao;
  }).finally(() => {
    renovando = null;
  });
  return renovando;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (demoAtiva() && !path.startsWith('/auth/')) return pedirDemo<T>(path, options);
  let response = await enviar(path, options);
  if (response.status === 401 && tokenDeAcesso && !path.startsWith('/auth/')) {
    if (await renovarSessao()) response = await enviar(path, options);
  }

  if (!response.ok) throw await errorFrom(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** Igual ao api(), mas devolve o corpo como arquivo (ex.: o áudio da voz do Assistente). */
export async function apiArquivo(path: string, options: RequestOptions = {}): Promise<Blob> {
  let response = await enviar(path, options);
  if (response.status === 401 && tokenDeAcesso && !path.startsWith('/auth/')) {
    if (await renovarSessao()) response = await enviar(path, options);
  }
  if (!response.ok) throw await errorFrom(response);
  return response.blob();
}
