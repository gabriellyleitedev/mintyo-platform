import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import LogoMintyo from '@/site/componentes/LogoMintyo';
import { jaMostrou, marcarMostrou } from '@/site/componentes/sessaoAbertura';

const DURACAO_MS = 2400;

export default function AberturaMarca({ chave }: { chave: string }) {
  const reduzir = useReducedMotion();
  const [aberta, setAberta] = useState(() => !jaMostrou(chave));

  useEffect(() => {
    if (!aberta) return;
    marcarMostrou(chave);
    const id = window.setTimeout(() => setAberta(false), DURACAO_MS);
    return () => window.clearTimeout(id);
  }, [aberta, chave]);

  if (reduzir) return null;

  return (
    <AnimatePresence>
      {aberta && (
        <motion.div
          role="presentation"
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#0b0e0c]"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.45, ease: 'easeOut' } }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, filter: 'blur(6px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)', transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } }}
          >
            <LogoMintyo animarPetala fundo="escuro" className="text-[30px] text-white md:text-[36px]" />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
