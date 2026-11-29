import { demoAtiva } from '@/demo/demo';
import { STORAGE_KEYS, armazenamento } from './storage';

// O que o Mintyo guarda neste navegador (lembretes, avisos, preferências), para a cópia de segurança e
// para "apagar tudo". O tema fica de fora: é do aparelho, não dos dados. Os lançamentos ficam na API;
// a chave antiga deles só entra no "apagar tudo".

const CHAVES_DE_DADOS = Object.values(STORAGE_KEYS).filter((c) => c !== STORAGE_KEYS.tema && c !== STORAGE_KEYS.lancamentos && c !== STORAGE_KEYS.dono);

/** Lê cada chave como JSON (o que não for JSON válido fica de fora) */
export function lerDadosLocais(): Record<string, unknown> {
  const dados: Record<string, unknown> = {};
  for (const chave of CHAVES_DE_DADOS) {
    try {
      const bruto = armazenamento().getItem(chave);
      if (bruto !== null) dados[chave] = JSON.parse(bruto);
    } catch {
      // chave corrompida: não entra na cópia
    }
  }
  return dados;
}

/** Substitui os dados pelos da cópia. Só chaves conhecidas são gravadas. */
export function gravarDadosLocais(dados: Record<string, unknown>): void {
  for (const chave of CHAVES_DE_DADOS) {
    try {
      if (chave in dados) armazenamento().setItem(chave, JSON.stringify(dados[chave]));
      else armazenamento().removeItem(chave);
    } catch {
      // storage cheio ou bloqueado
    }
  }
}

export function apagarDadosLocais(): void {
  for (const chave of [...CHAVES_DE_DADOS, STORAGE_KEYS.lancamentos]) {
    try { armazenamento().removeItem(chave); } catch { /* bloqueado */ }
  }
  // Na demonstração a aba continua marcada como demonstração
  if (demoAtiva()) return;
  try { sessionStorage.clear(); } catch { /* bloqueado */ }
}

/** Faz o navegador baixar um arquivo gerado na hora */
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
