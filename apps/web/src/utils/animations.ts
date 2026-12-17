import type { Variants } from 'framer-motion';

export const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.12, delayChildren: 0.1 },
  },
};

export const itemVariants: Variants = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
};

export function revelarAoRolar(ordem = 0) {
  return {
    initial: { opacity: 0, y: 48, scale: 0.97 },
    whileInView: { opacity: 1, y: 0, scale: 1 },
    viewport: { once: false, amount: 0.2, margin: '0px 0px -40px 0px' },
    transition: { type: 'spring' as const, stiffness: 120, damping: 20, mass: 0.9, delay: ordem * 0.08 },
  };
}

export const itemVariantsSutil: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
};

/** Revelar ao rolar só no celular; no monitor a página é fixa e entra uma vez só */
export function animacaoDeCartao(ordem = 0) {
  return window.matchMedia('(min-width: 1024px)').matches ? { variants: itemVariants } : revelarAoRolar(ordem);
}
