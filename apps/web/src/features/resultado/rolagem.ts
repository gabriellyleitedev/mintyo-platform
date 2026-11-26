/** Primeiro ancestral que rola (o painel do Layout). */
export function areaDeRolagem(el: HTMLElement | null): HTMLElement | null {
  for (let atual = el?.parentElement ?? null; atual; atual = atual.parentElement) {
    const { overflowY } = getComputedStyle(atual);
    if (overflowY === 'auto' || overflowY === 'scroll') return atual;
  }
  return null;
}
