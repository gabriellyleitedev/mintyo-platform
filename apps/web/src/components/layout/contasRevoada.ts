// Contas da Revoada (bolinhas do menu voando até a pílula do cabeçalho), fora do componente
// para o Fast Refresh do Vite.

/** Centro de um ícone do menu lateral, de onde sai uma bolinha */
export interface OrigemBolinha {
  href: string;
  x: number;
  y: number;
}

/** Tempo de voo de cada bolinha e o atraso entre uma e outra */
export const VOO_S = 0.6;
export const INTERVALO_S = 0.05;
export const ATRASO_INICIAL_S = 0.08;

/** Quando a bolinha `ordem` chega à pílula (a pílula usa para acender o ícone na hora certa) */
export const chegadaDaBolinha = (ordem: number) => ATRASO_INICIAL_S + ordem * INTERVALO_S + VOO_S * 0.85;

/** Centro dos ícones do menu lateral visíveis agora (marcados com data-nav-href) */
export function origensDoMenuLateral(): OrigemBolinha[] {
  return [...document.querySelectorAll<HTMLElement>('[data-nav-href]')]
    .map((el) => {
      const r = (el.querySelector('svg') ?? el).getBoundingClientRect();
      return { href: el.dataset.navHref ?? '', x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })
    .filter((o) => o.href && o.x > 0 && o.y > 0);
}
