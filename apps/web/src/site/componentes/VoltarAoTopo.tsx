import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp } from 'lucide-react';

// Botão "voltar ao topo": bolinha escura com a seta verde no canto de baixo, à direita.
export default function VoltarAoTopo() {
  const [mostra, setMostra] = useState(false);

  useEffect(() => {
    let quadro = 0;
    const medir = () => { quadro = 0; setMostra(window.scrollY > window.innerHeight); };
    const aoRolar = () => { if (!quadro) quadro = requestAnimationFrame(medir); };
    medir();
    window.addEventListener('scroll', aoRolar, { passive: true });
    return () => { window.removeEventListener('scroll', aoRolar); cancelAnimationFrame(quadro); };
  }, []);

  return (
    <AnimatePresence>
      {mostra && (
        <motion.a
          href="#"
          aria-label="Voltar ao topo"
          initial={{ opacity: 0, y: 16, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.9 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-5 right-5 z-40 grid h-12 w-12 place-items-center rounded-full border border-white/10 bg-[#0d110e]/90 text-[#a3e635] shadow-[0_12px_30px_-8px_rgb(0_0_0/0.6),inset_0_1px_0_rgb(255_255_255/0.08)] backdrop-blur-md transition-transform duration-300 hover:-translate-y-0.5 active:scale-95 md:bottom-8 md:right-8"
        >
          <ArrowUp className="h-5 w-5" strokeWidth={2.4} />
        </motion.a>
      )}
    </AnimatePresence>
  );
}
