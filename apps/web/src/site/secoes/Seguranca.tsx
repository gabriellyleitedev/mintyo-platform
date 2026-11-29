import { useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { Check, EyeOff, KeyRound, Lock, ShieldCheck, UserRound, Wallet } from 'lucide-react';
import { SEGURANCA as S } from '@/site/textos';
import { Etiqueta } from '@/site/componentes/TituloSecao';
import { cascata, sobe } from '@/site/componentes/animacoes';
import { cn } from '@/site/componentes/cn';

const SUAVE = [0.16, 1, 0.3, 1] as const;
const ICONES = [ShieldCheck, EyeOff, Wallet, KeyRound];

// Seção "Segurança" (parte clara).
export default function Seguranca() {
  return (
    <section id="seguranca" className="relative px-4 pt-40 sm:px-6 md:pt-56">
      <div className="mx-auto grid max-w-6xl gap-14 lg:grid-cols-[1fr_minmax(0,460px)] lg:items-center lg:gap-20">
        <motion.div variants={cascata} initial="oculto" whileInView="visivel" viewport={{ once: true, amount: 0.3 }}>
          <motion.div variants={sobe}><Etiqueta claro>{S.etiqueta}</Etiqueta></motion.div>
          <motion.h2 variants={sobe} className="mt-7 text-[34px] font-medium leading-[1.08] tracking-[-0.03em] text-[#101512] md:text-[52px]">
            {S.titulo} <span className="text-[#4d7c0f]">{S.tituloDestaque}</span>
          </motion.h2>
          <motion.p variants={sobe} className="mt-6 max-w-lg text-lg leading-relaxed text-[#59625c]">{S.subtitulo}</motion.p>

          <ul className="mt-10 border-t border-black/[0.08]">
            {S.itens.map((item, i) => {
              const Icone = ICONES[i];
              return (
                <motion.li key={item.titulo} variants={sobe} className="flex gap-4 border-b border-black/[0.08] py-5">
                  <Icone className="mt-0.5 h-5 w-5 shrink-0 text-[#4d7c0f]" strokeWidth={1.8} />
                  <div>
                    <h3 className="text-[17px] font-medium text-[#101512]">{item.titulo}</h3>
                    <p className="mt-1 text-[15px] leading-relaxed text-[#59625c]">{item.texto}</p>
                  </div>
                </motion.li>
              );
            })}
          </ul>
        </motion.div>

        <motion.div
          className="relative order-first lg:order-none"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 1, ease: SUAVE }}
        >
          {/* luz atrás do vidro (sem nada atrás, o vidro não aparece) */}
          <div aria-hidden className="pointer-events-none absolute -inset-10 -z-10">
            <div className="absolute left-[-6%] top-[4%] h-[62%] w-[70%] rounded-full bg-[radial-gradient(closest-side,rgb(140_207_29/0.85),transparent)]" />
            <div className="absolute bottom-[0%] right-[-6%] h-[62%] w-[70%] rounded-full bg-[radial-gradient(closest-side,rgb(181_236_74/0.8),transparent)]" />
          </div>
          <CartaoQuemVe />
        </motion.div>
      </div>
    </section>
  );
}

// ---------- cartão: quem vê os seus números ----------

// As linhas entram uma de cada vez (uma vez só) quando o cartão aparece
function CartaoQuemVe() {
  const ref = useRef<HTMLDivElement>(null);
  const visto = useInView(ref, { once: true, amount: 0.4 });
  const parado = !!useReducedMotion();
  const mostra = visto || parado;

  return (
    <div ref={ref} data-cabecalho-escuro className="vidro-plano relative overflow-hidden rounded-[28px] border border-white/15 p-4 text-white sm:p-6 md:p-8">
      {/* luz verde bem suave no canto */}
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgb(140_207_29/0.18),transparent_70%)]" />

      <div className="relative">
        <p className="flex items-center gap-2 text-[15px] font-medium">
          <ShieldCheck className="h-5 w-5 text-[#b5ec4a]" />
          {S.cartao.titulo}
        </p>

        <ul className="mt-6 space-y-2.5">
          {S.cartao.linhas.map((linha, i) => (
            <motion.li
              key={linha.quem}
              initial={parado ? false : { opacity: 0, y: 12 }}
              animate={mostra ? { opacity: 1, y: 0 } : undefined}
              transition={{ duration: 0.6, delay: 0.2 + i * 0.25, ease: SUAVE }}
              className={cn(
                'flex items-center gap-2.5 rounded-2xl border px-3 py-3 sm:gap-3 sm:px-4',
                linha.ve ? 'border-[#8ccf1d]/30 bg-[#8ccf1d]/[0.07]' : 'border-white/[0.08] bg-white/[0.03]'
              )}
            >
              <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full sm:h-9 sm:w-9', linha.ve ? 'bg-[#8ccf1d] text-[#041a02]' : 'bg-white/[0.06] text-white/45')}>
                {linha.ve ? <UserRound className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-medium leading-tight sm:text-[15px]">{linha.quem}</span>
                <span className="mt-0.5 block text-[11.5px] leading-tight text-white/60 sm:text-[12px]">{linha.detalhe}</span>
              </span>
              <span
                className={cn(
                  'flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold sm:px-2.5 sm:text-[12px]',
                  linha.ve ? 'bg-[#8ccf1d] text-[#041a02]' : 'bg-white/[0.06] text-white/55'
                )}
              >
                {linha.ve && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                {linha.estado}
              </span>
            </motion.li>
          ))}
        </ul>

        <p className="mt-6 flex items-start gap-2 text-[13px] leading-relaxed text-white/70">
          <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-[#b5ec4a]" />
          {S.cartao.rodape}
        </p>
      </div>
    </div>
  );
}
