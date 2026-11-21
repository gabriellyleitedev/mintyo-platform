import { useEffect } from 'react';

// Links internos do site (#ajuda, #seguranca, "Fale conosco"...) deslizam até a seção em vez de
// pular: acelera devagar, desacelera no fim.
export function useRolagemSuave(folga = 88) {
  useEffect(() => {
    const parado = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let quadro = 0;
    const cancelar = () => { cancelAnimationFrame(quadro); quadro = 0; };

    // acelera e desacelera (ease-in-out cúbico)
    const suave = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

    const aoClicar = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.('a[href^="#"]');
      if (!link) return;
      const id = decodeURIComponent(link.getAttribute('href')!.slice(1));
      const alvo = id ? document.getElementById(id) : null;
      if (id && !alvo) return; // âncora que não existe: deixa o navegador decidir
      e.preventDefault();

      const destino = alvo ? Math.max(0, alvo.getBoundingClientRect().top + window.scrollY - folga) : 0;
      window.history.replaceState(null, '', id ? `#${id}` : window.location.pathname + window.location.search);
      if (parado) { window.scrollTo(0, destino); return; }

      const inicio = window.scrollY;
      const distancia = destino - inicio;
      const duracao = Math.min(1600, Math.max(700, Math.abs(distancia) * 0.35));
      const t0 = performance.now();
      cancelar();
      const passo = (agora: number) => {
        const p = Math.min(1, (agora - t0) / duracao);
        window.scrollTo(0, inicio + distancia * suave(p));
        quadro = p < 1 ? requestAnimationFrame(passo) : 0;
      };
      quadro = requestAnimationFrame(passo);
    };

    document.addEventListener('click', aoClicar);
    window.addEventListener('wheel', cancelar, { passive: true });
    window.addEventListener('touchstart', cancelar, { passive: true });
    return () => {
      cancelar();
      document.removeEventListener('click', aoClicar);
      window.removeEventListener('wheel', cancelar);
      window.removeEventListener('touchstart', cancelar);
    };
  }, [folga]);
}
