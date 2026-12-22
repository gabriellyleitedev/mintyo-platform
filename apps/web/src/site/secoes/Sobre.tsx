import BotaoDemo from '@/site/componentes/BotaoDemo';
import { motion } from 'framer-motion';
import { SOBRE as S } from '@/site/textos';
import { Etiqueta } from '@/site/componentes/TituloSecao';
import { cascata, sobe } from '@/site/componentes/animacoes';

export default function Sobre() {
  return (
    <section id="sobre" className="px-6 py-16 md:py-20">
      <motion.div variants={cascata} initial="oculto" whileInView="visivel" viewport={{ once: true, amount: 0.2 }} className="mx-auto max-w-5xl">
        <div className="mx-auto max-w-2xl text-center">
          <motion.div variants={sobe}><Etiqueta claro>{S.etiqueta}</Etiqueta></motion.div>
          <motion.h2 variants={sobe} className="mt-6 text-balance text-[34px] font-medium leading-[1.1] tracking-[-0.03em] text-[#101512] md:text-[48px]">{S.titulo}</motion.h2>
          <motion.p variants={sobe} className="mt-5 text-lg leading-relaxed text-[#59625c]">{S.subtitulo}</motion.p>
        </div>

        <motion.ul variants={sobe} className="mt-12 grid gap-4 md:grid-cols-3">
          {S.itens.map((item) => (
            <li key={item.titulo} className="rounded-[24px] border border-black/[0.06] bg-[#f3f5f3] p-6">
              <h3 className="text-[17px] font-semibold text-[#101512]">{item.titulo}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[#59625c]">{item.texto}</p>
            </li>
          ))}
        </motion.ul>

        <motion.div variants={sobe} className="mt-10 flex flex-wrap justify-center gap-3">
          <BotaoDemo className="border border-black/10 shadow-[0_10px_30px_-12px_rgb(16_21_18/0.35)]" />
          <a href={S.repositorio} target="_blank" rel="noopener noreferrer" className="rounded-full border border-black/15 px-8 py-3.5 font-semibold text-[#101512] transition-transform hover:scale-[1.03] active:scale-95">{S.codigo}</a>
        </motion.div>
      </motion.div>
    </section>
  );
}
