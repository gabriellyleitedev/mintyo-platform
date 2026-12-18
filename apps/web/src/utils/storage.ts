
export const STORAGE_KEYS = {
  lancamentos: '@mintyo:lancamentos',
  notificacoes: '@mintyo:notificacoes',
  perfil: '@mintyo:perfil',
  historicoBusca: 'mintyo-history',
  lembretes: '@mintyo:lembretes',
  tema: '@mintyo:tema',
  dono: '@mintyo:dono',
  ultimaConversa: '@mintyo:ultima-conversa',
  visao: '@mintyo:visao',
} as const;

const CHAVES_ANTIGAS: Record<string, string> = {
  '@treeyo:lancamentos': STORAGE_KEYS.lancamentos,
  '@treeyo:notificacoes': STORAGE_KEYS.notificacoes,
  '@treeyo:perfil': STORAGE_KEYS.perfil,
  'treeyo-history': STORAGE_KEYS.historicoBusca,
  '@treeyo:lembretes': STORAGE_KEYS.lembretes,
  '@treeyo:tema': STORAGE_KEYS.tema,
  '@treeyo:dono': STORAGE_KEYS.dono,
};

export const chaveAtual = (chave: string): string => CHAVES_ANTIGAS[chave] ?? chave;

try {
  for (const [antiga, nova] of Object.entries(CHAVES_ANTIGAS)) {
    const valor = localStorage.getItem(antiga);
    if (valor !== null && localStorage.getItem(nova) === null) localStorage.setItem(nova, valor);
    localStorage.removeItem(antiga);
  }
} catch { /* navegador sem localStorage: nada a migrar */ }

export type ChaveStorage = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

const memoria = new Map<string, string>();
const NA_MEMORIA: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = {
  getItem: (chave) => memoria.get(chave) ?? null,
  setItem: (chave, valor) => void memoria.set(chave, valor),
  removeItem: (chave) => void memoria.delete(chave),
};
let soMemoria = false;

export function usarMemoria(ligar: boolean): void {
  soMemoria = ligar;
  memoria.clear();
}

export const armazenamento = () => (soMemoria ? NA_MEMORIA : localStorage);

export function lerStorage<T>(chave: ChaveStorage, padrao: T, interpretar: (dados: unknown) => T): T {
  try {
    const salvo = armazenamento().getItem(chave);
    return salvo ? interpretar(JSON.parse(salvo)) : padrao;
  } catch {
    return padrao;
  }
}

export function salvarStorage(chave: ChaveStorage, valor: unknown): void {
  try {
    armazenamento().setItem(chave, JSON.stringify(valor));
  } catch {
    // sem acesso ao armazenamento
  }
}

const DO_USUARIO: ChaveStorage[] = [STORAGE_KEYS.notificacoes, STORAGE_KEYS.perfil, STORAGE_KEYS.historicoBusca, STORAGE_KEYS.lembretes, STORAGE_KEYS.dono, STORAGE_KEYS.ultimaConversa];

export function apagarDadosDoUsuario(): void {
  try {
    DO_USUARIO.forEach((chave) => armazenamento().removeItem(chave));
  } catch {
    // sem acesso ao armazenamento
  }
}

export function assumirDono(id: string): boolean {
  try {
    const atual = armazenamento().getItem(STORAGE_KEYS.dono);
    if (atual === id) return false;
    apagarDadosDoUsuario();
    armazenamento().setItem(STORAGE_KEYS.dono, id);
  } catch {
    // sem acesso ao armazenamento
  }
  return true;
}

export function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

export function textoOuVazio(valor: unknown): string {
  return typeof valor === 'string' ? valor : '';
}

export function isOneOf<T extends string>(opcoes: readonly T[], valor: unknown): valor is T {
  return opcoes.some((opcao) => opcao === valor);
}
