import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';
import { areaDeRolagem } from './rolagem';

/**
 * Barra que gruda logo abaixo do cabeçalho fixo ao rolar: vira vidro quando a página desce
 * e mostra, numa linha verde fina, quanto da página já passou.
 */
export default function BarraFixa({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [grudada, setGrudada] = useState(false);
  const progresso = useMotionValue(0);
  const suave = useSpring(progresso, { stiffness: 200, damping: 30, restDelta: 0.001 });

  useEffect(() => {
    const area = areaDeRolagem(ref.current);
    if (!area) return;
    const atualizar = () => {
      const total = area.scrollHeight - area.clientHeight;
      progresso.set(total > 0 ? area.scrollTop / total : 0);
      setGrudada(area.scrollTop > 8);
    };
    atualizar();
    area.addEventListener('scroll', atualizar, { passive: true });
    const observador = new ResizeObserver(atualizar);
    observador.observe(area);
    return () => {
      area.removeEventListener('scroll', atualizar);
      observador.disconnect();
    };
  }, [progresso]);

  return (
    <div
      ref={ref}
      data-barra-fixa=""
      className={`relative md:sticky md:top-[72px] z-30 md:-mx-8 md:px-8 xl:-mx-10 xl:px-10 py-2 transition-[background-color,box-shadow] duration-300 ${
        grudada ? 'md:bg-surface/75 md:backdrop-blur-xl md:backdrop-saturate-150 md:shadow-[0_12px_32px_-18px_var(--tema-sombra)]' : ''
      }`}
    >
      {children}
      <motion.span
        aria-hidden="true"
        className="hidden md:block absolute left-0 right-0 bottom-0 h-[2px] origin-left bg-gradient-to-r from-[#8ccf1d]/40 via-[#8ccf1d] to-[#a3e635] shadow-[0_0_12px_rgba(140,207,29,0.7)]"
        style={{ scaleX: suave, opacity: grudada ? 1 : 0 }}
      />
    </div>
  );
}
