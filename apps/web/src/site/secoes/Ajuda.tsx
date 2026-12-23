import { useId, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { AJUDA as A } from '@/site/textos';
import { Etiqueta } from '@/site/componentes/TituloSecao';
import { cascata, sobe } from '@/site/componentes/animacoes';
import BotaoDemo from '@/site/componentes/BotaoDemo';
import { cn } from '@/site/componentes/cn';

const SUAVE = [0.16, 1, 0.3, 1] as const;
const FUNDO =
  'radial-gradient(45% 40% at 25% 20%, #8ccf1d 0%, transparent 70%), radial-gradient(55% 50% at 85% 25%, #4d7c0f 0%, transparent 70%), radial-gradient(35% 35% at 80% 85%, #6b9a2a 0%, transparent 70%), #111909';

export default function Ajuda() {
  const [aberta, setAberta] = useState<number | null>(0);
  const parado = !!useReducedMotion();

  return (
    <section id="ajuda" className="relative px-6 pb-16 pt-24 md:pb-20 md:pt-32">
      <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[minmax(0,380px)_1fr] lg:gap-20">
        <motion.div
          variants={cascata}
          initial="oculto"
          whileInView="visivel"
          viewport={{ once: true, amount: 0.4 }}
          className="lg:sticky lg:top-28 lg:self-start"
        >
          <motion.div variants={sobe}><Etiqueta claro>{A.etiqueta}</Etiqueta></motion.div>
          <motion.h2 variants={sobe} className="mt-7 text-[34px] font-medium leading-[1.08] tracking-[-0.03em] text-[#101512] md:text-[48px]">
            {A.titulo}
          </motion.h2>
          <motion.p variants={sobe} className="mt-5 max-w-sm text-lg leading-relaxed text-[#59625c]">{A.subtitulo}</motion.p>
          <motion.div variants={sobe} className="mt-10 hidden lg:block">
            <motion.div
              data-cabecalho-escuro
              className="relative overflow-hidden rounded-[28px] p-4 shadow-[0_30px_60px_-30px_rgb(16_21_18/0.45)]"
              style={{ background: FUNDO }}
              animate={parado ? undefined : { y: [0, -10, 0], rotate: [0, 0.8, 0] }}
              transition={{ duration: 5.7, repeat: Infinity, ease: 'easeInOut' }}
            >
              <div className="rounded-[22px] border border-white/20 bg-[#0b0f0c]/45 p-5 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.15),0_30px_60px_-20px_rgb(0_0_0/0.55)] backdrop-blur-xl">
                <p className="text-[19px] font-medium">{A.demo.titulo}</p>
                <p className="mt-2 text-[15px] leading-relaxed text-white/70">{A.demo.texto}</p>
                <BotaoDemo className="mt-5 w-fit" />
              </div>
            </motion.div>
          </motion.div>
        </motion.div>

        <motion.ul
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.9, ease: SUAVE }}
          className="border-t border-black/[0.08]"
        >
          {A.perguntas.map((item, i) => (
            <Pergunta
              key={item.pergunta}
              pergunta={item.pergunta}
              resposta={item.resposta}
              aberta={aberta === i}
              aoClicar={() => setAberta(aberta === i ? null : i)}
            />
          ))}
        </motion.ul>
      </div>
    </section>
  );
}

function Pergunta({ pergunta, resposta, aberta, aoClicar }: { pergunta: string; resposta: string; aberta: boolean; aoClicar: () => void }) {
  const id = useId();
  return (
    <li className="border-b border-black/[0.08]">
      <h3>
        <button
          type="button"
          onClick={aoClicar}
          aria-expanded={aberta}
          aria-controls={id}
          className="group flex w-full items-center gap-6 py-6 text-left"
        >
          <span className={cn('flex-1 text-[17px] font-medium transition-colors md:text-[19px]', aberta ? 'text-[#101512]' : 'text-[#101512]/80 group-hover:text-[#101512]')}>
            {pergunta}
          </span>
          <span
            className={cn(
              'grid h-9 w-9 shrink-0 place-items-center rounded-full border transition-[background-color,border-color,color,transform] duration-300',
              aberta ? 'rotate-45 border-[#8ccf1d] bg-[#8ccf1d] text-[#041a02]' : 'border-black/10 text-[#101512]/60 group-hover:border-black/25'
            )}
          >
            <Plus className="h-4 w-4" strokeWidth={2.2} />
          </span>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {aberta && (
          <motion.div
            id={id}
            role="region"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.4, ease: SUAVE }}
            className="overflow-hidden"
          >
            <p className="max-w-2xl pb-6 pr-14 text-[16px] leading-relaxed text-[#59625c]">{resposta}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}
