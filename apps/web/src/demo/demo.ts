import type { RequestOptions } from '@/api/client';
import type { Sessao } from '@/api/types';
import { usarMemoria } from '@/utils/storage';

const MARCA = 'mintyo:demo';

export const SESSAO_DEMO: Sessao = {
  accessToken: '',
  expiresIn: 0,
  user: { id: 'demonstracao', email: '', firstName: 'Gabi', lastName: 'Leite' },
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
  usarMemoria(true);
  try {
    sessionStorage.setItem(MARCA, '1');
  } catch {
    // sem acesso ao armazenamento
  }
}

export function desligarDemo() {
  ativa = false;
  servidor = null;
  usarMemoria(false);
  try {
    sessionStorage.removeItem(MARCA);
  } catch {
    // sem acesso ao armazenamento
  }
}

export async function pedirDemo<T>(path: string, options: RequestOptions): Promise<T> {
  servidor ??= import('./servidor').then((m) => m.criarServidorDemo()).catch((erro: unknown) => {
    servidor = null;
    throw erro;
  });
  return (await servidor)<T>(path, options);
}
