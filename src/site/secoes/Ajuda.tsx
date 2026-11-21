import { useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageCircle, Plus } from 'lucide-react';
import { AJUDA as A, CONTATO } from '@/site/textos';
import { Etiqueta } from '@/site/componentes/TituloSecao';
import { cascata, sobe } from '@/site/componentes/animacoes';
import { cn } from '@/site/componentes/cn';

const SUAVE = [0.16, 1, 0.3, 1] as const;

// link do contato: WhatsApp tem preferência; sem nenhum, o bloco não aparece
const linkContato = CONTATO.whatsapp
  ? `https://wa.me/${CONTATO.whatsapp.replace(/\D/g, '')}`
  : CONTATO.email ? `mailto:${CONTATO.email}` : '';

// Seção "Ajuda" (parte clara, entre Pacote e rodapé): perguntas frequentes que abrem e fecham, uma de
// cada vez, separadas só por linhas finas.
export default function Ajuda() {
  const [aberta, setAberta] = useState<number | null>(0);

  return (
    <section id="ajuda" className="relative px-6 pb-28 pt-24 md:pb-36 md:pt-32">
      <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[minmax(0,380px)_1fr] lg:gap-20">
        <motion.div
          variants={cascata}
          initial="oculto"
          whileInView="visivel"
          viewport={{ once: true, amount: 0.4 }}
          className="lg:self-start"
        >
          <motion.div variants={sobe}><Etiqueta claro>{A.etiqueta}</Etiqueta></motion.div>
          <motion.h2 variants={sobe} className="mt-7 text-[34px] font-medium leading-[1.08] tracking-[-0.03em] text-[#101512] md:text-[48px]">
            {A.titulo}
          </motion.h2>
          <motion.p variants={sobe} className="mt-5 max-w-sm text-lg leading-relaxed text-[#59625c]">{A.subtitulo}</motion.p>
          {linkContato && <motion.div variants={sobe} className="mt-10 hidden lg:block"><Contato /></motion.div>}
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

        {linkContato && <div className="lg:hidden"><Contato /></div>}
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
              aberta ? 'rotate-45 border-[#1fba11] bg-[#1fba11] text-[#041a02]' : 'border-black/10 text-[#101512]/60 group-hover:border-black/25'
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

// "Não achou? Fale com a gente" (só aparece quando há um contato em CONTATO)
function Contato() {
  return (
    <div id="contato" className="rounded-[24px] bg-[#f3f5f3] p-6">
      <p className="text-[17px] font-medium text-[#101512]">{A.contato.titulo}</p>
      <p className="mt-1 text-[15px] text-[#59625c]">{A.contato.texto}</p>
      <a
        href={linkContato}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#101512] px-5 py-3 text-[15px] font-semibold text-white transition-transform duration-300 hover:scale-[1.03] active:scale-95"
      >
        <MessageCircle className="h-4 w-4" />
        {A.contato.botao}
      </a>
    </div>
  );
}
