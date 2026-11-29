import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { ATRASO_INICIAL_S, INTERVALO_S, VOO_S, type OrigemBolinha } from './contasRevoada';

/**
 * Modo foco: cada ícone do menu lateral vira uma bolinha verde, voa em curva até o seu lugar
 * na pílula do cabeçalho (marcado com data-nav-topo-href) e estoura, dando lugar ao ícone.
 * Só movimento, escala e opacidade: a placa de vídeo faz sem pesar.
 */
export default function Revoada({ origens, aoTerminar }: { origens: OrigemBolinha[]; aoTerminar: () => void }) {
  const [alvos, setAlvos] = useState<Record<string, { x: number; y: number }> | null>(null);

  // Os destinos só existem depois que a pílula aparece: mede no quadro seguinte
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const medidos: Record<string, { x: number; y: number }> = {};
      for (const o of origens) {
        const el = document.querySelector(`[data-nav-topo-href="${o.href}"] svg`);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        medidos[o.href] = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }
      setAlvos(medidos);
    });
    const fim = setTimeout(aoTerminar, (ATRASO_INICIAL_S + origens.length * INTERVALO_S + VOO_S) * 1000 + 300);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(fim);
    };
  }, [origens, aoTerminar]);

  return createPortal(
    <div aria-hidden="true" className="fixed inset-0 z-[90] pointer-events-none">
      {origens.map((o, i) => {
        const alvo = alvos?.[o.href];
        const atraso = ATRASO_INICIAL_S + i * INTERVALO_S;
        return (
          <motion.span
            key={o.href}
            className="absolute w-2.5 h-2.5 -ml-[5px] -mt-[5px] rounded-full bg-[#8ccf1d] shadow-[0_0_12px_rgba(140,207,29,0.85)]"
            style={{ left: o.x, top: o.y }}
            // O ícone "encolhe" numa bolinha no lugar dele...
            initial={{ scale: 2.4, opacity: 0 }}
            animate={
              alvo
                ? { x: alvo.x - o.x, y: alvo.y - o.y, scale: [1, 0.8, 2.6], opacity: [1, 1, 0] }
                : { scale: 1, opacity: 1 }
            }
            // ...e voa em curva: o eixo x acelera devagar e o y sai rápido, desenhando um arco
            transition={{
              x: { duration: VOO_S, delay: atraso, ease: [0.55, 0, 0.75, 0.6] },
              y: { duration: VOO_S, delay: atraso, ease: [0.2, 0.7, 0.3, 1] },
              scale: { duration: VOO_S + 0.15, delay: atraso, times: [0, 0.8, 1] },
              opacity: { duration: VOO_S + 0.15, delay: atraso, times: [0, 0.8, 1] },
            }}
          />
        );
      })}
    </div>,
    document.body,
  );
}
