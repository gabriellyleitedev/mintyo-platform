import { demoAtiva } from '@/demo/demo';
import { STORAGE_KEYS, armazenamento } from './storage';

const CHAVES_DE_DADOS = Object.values(STORAGE_KEYS).filter((c) => c !== STORAGE_KEYS.tema && c !== STORAGE_KEYS.lancamentos && c !== STORAGE_KEYS.dono);

export function lerDadosLocais(): Record<string, unknown> {
  const dados: Record<string, unknown> = {};
  for (const chave of CHAVES_DE_DADOS) {
    try {
      const bruto = armazenamento().getItem(chave);
      if (bruto !== null) dados[chave] = JSON.parse(bruto);
    } catch {
      // sem acesso ao armazenamento
    }
  }
  return dados;
}

export function gravarDadosLocais(dados: Record<string, unknown>): void {
  for (const chave of CHAVES_DE_DADOS) {
    try {
      if (chave in dados) armazenamento().setItem(chave, JSON.stringify(dados[chave]));
      else armazenamento().removeItem(chave);
    } catch {
      // sem acesso ao armazenamento
    }
  }
}

export function apagarDadosLocais(): void {
  for (const chave of [...CHAVES_DE_DADOS, STORAGE_KEYS.lancamentos]) {
    try { armazenamento().removeItem(chave); } catch { /* bloqueado */ }
  }
  if (demoAtiva()) return;
  try { sessionStorage.clear(); } catch { /* bloqueado */ }
}

export function baixarArquivo(nome: string, conteudo: string, tipo: string): void {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
