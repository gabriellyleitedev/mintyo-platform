import type { RequestOptions } from '@/api/client';
import type { Sessao } from '@/api/types';
import { usarMemoria } from '@/utils/storage';

// Demonstração: painel com dados de exemplo, sem conta e sem API. A marca vale só para esta aba (recarregar continua nela).
const MARCA = 'mintyo:demo';

export const SESSAO_DEMO: Sessao = {
  accessToken: '',
  expiresIn: 0,
  user: { id: 'demonstracao', email: '', firstName: 'Ana', lastName: 'Souza' },
};

let ativa = false;
let servidor: Promise<<T>(path: string, options?: RequestOptions) => T> | null = null;

export const demoAtiva = () => ativa;

export function demoMarcada(): boolean {
  try {
    return sessionStorage.getItem(MARCA) !== null;
  } catch {
    return false;
  }
}

export function ligarDemo() {
  if (ativa) return;
  ativa = true;
  servidor = null;
  // Os dados guardados de quem tem conta neste navegador ficam intocados
  usarMemoria(true);
  try {
    sessionStorage.setItem(MARCA, '1');
  } catch {
    // bloqueado: a demonstração só não sobrevive a recarregar a página
  }
}

export function desligarDemo() {
  ativa = false;
  servidor = null;
  usarMemoria(false);
  try {
    sessionStorage.removeItem(MARCA);
  } catch {
    // bloqueado: não havia marca
  }
}

// O servidor de mentira só é baixado por quem abre a demonstração
export async function pedirDemo<T>(path: string, options: RequestOptions): Promise<T> {
  servidor ??= import('./servidor').then((m) => m.criarServidorDemo()).catch((erro: unknown) => {
    servidor = null;
    throw erro;
  });
  return (await servidor)<T>(path, options);
}
