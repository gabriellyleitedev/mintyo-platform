// Ids no formato UUID v7: começam pelo instante da criação, então comparar como texto segue a ordem de cadastro.
// O id local é provisório: a API devolve o definitivo, que segue a mesma ordem.
export function novoIdLancamento(agora: number = Date.now()): string {
  const tempo = agora.toString(16).padStart(12, '0');
  const aleatorio = Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => b.toString(16).padStart(2, '0')).join('');
  const variante = ((parseInt(aleatorio[3], 16) & 0x3) | 0x8).toString(16);
  return `${tempo.slice(0, 8)}-${tempo.slice(8)}-7${aleatorio.slice(0, 3)}-${variante}${aleatorio.slice(4, 7)}-${aleatorio.slice(8, 20)}`;
}

/** Ordem de cadastro decrescente (o mais novo primeiro). */
export const compararIdsDesc = (a: string, b: string): number => (a < b ? 1 : a > b ? -1 : 0);
