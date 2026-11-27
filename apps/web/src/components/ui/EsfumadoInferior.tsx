import { useEffect, useRef, useState } from 'react';
import { areaDeRolagem } from '@/features/resultado/rolagem';

/**
 * Esfumado no pé da área que rola: o conteúdo cortado pela borda some aos poucos, em vez de parecer
 * cortado sem querer. Some quando a página chega ao fim. Só um degradê (sem desfoque, que trava).
 * Vai como último filho da página; não ocupa espaço.
 */
export default function EsfumadoInferior() {
  const ref = useRef<HTMLDivElement>(null);
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    const area = areaDeRolagem(ref.current);
    const alvo: HTMLElement | Window = area ?? window;
    const medir = () => {
      const fim = area
        ? area.scrollTop + area.clientHeight >= area.scrollHeight - 8
        : window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 8;
      setVisivel(!fim);
    };
    medir();
    alvo.addEventListener('scroll', medir, { passive: true });
    const observador = new ResizeObserver(medir);
    observador.observe(area ?? document.documentElement);
    return () => {
      alvo.removeEventListener('scroll', medir);
      observador.disconnect();
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none sticky bottom-0 z-20 h-24 -mt-24 md:-mx-8 xl:-mx-10 bg-gradient-to-t from-surface via-surface/70 to-transparent transition-opacity duration-300 ${visivel ? 'opacity-100' : 'opacity-0'}`}
    />
  );
}
