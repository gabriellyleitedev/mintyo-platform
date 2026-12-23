import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import LogoMintyo from '@/site/componentes/LogoMintyo';
import { jaMostrou, marcarMostrou } from '@/site/componentes/sessaoAbertura';

const DURACAO_MS = 2800;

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
          exit={{ opacity: 0, transition: { duration: 0.5, ease: 'easeOut' } }}
        >
          <motion.div
            aria-hidden
            className="absolute h-[70vmin] w-[120vmin] rounded-full bg-[radial-gradient(closest-side,rgb(140_207_29/0.32),transparent)]"
            initial={{ opacity: 0, scale: 0.3 }}
            animate={{ opacity: [0, 1, 0.7], scale: [0.3, 1.1, 1] }}
            transition={{ duration: 1.8, ease: 'easeOut' }}
          />
          <motion.div
            className="relative"
            initial={{ scale: 0.9 }}
            animate={{ scale: 1.04, transition: { duration: DURACAO_MS / 1000, ease: 'easeOut' } }}
            exit={{ scale: 1.25, transition: { duration: 0.5, ease: 'easeIn' } }}
          >
            <LogoMintyo animarPetala fundo="escuro" className="text-[clamp(46px,12vw,132px)] text-white" />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
