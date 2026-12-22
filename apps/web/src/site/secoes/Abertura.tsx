import { useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import Aurora from '@/site/componentes/Aurora';
import Notificacoes from '@/site/componentes/Notificacoes';
import { cn } from '@/site/componentes/cn';
import { ABERTURA, BOTOES, MENU } from '@/site/textos';
import { ROTAS_SITE } from '@/site/rotas';

const SUAVE = [0.16, 1, 0.3, 1] as const;
const TITULO = 'text-[clamp(46px,7.2vw,128px)] md:portrait:text-[9.2vw] font-normal leading-[0.98] tracking-[-0.045em] text-white [text-shadow:0_2px_30px_rgb(0_0_0/0.8)]';

export default function Abertura() {
  const ref = useRef<HTMLElement>(null);
  const semMovimento = !!useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  const paraEsquerda = useTransform(scrollYProgress, [0.05, 0.95], ['0vw', '-85vw']);
  const paraDireita = useTransform(scrollYProgress, [0.05, 0.95], ['0vw', '85vw']);
  const cresce = useTransform(scrollYProgress, [0.05, 0.95], [1, 1.5]);
  const some = useTransform(scrollYProgress, [0, 0.35], [1, 0]);

  return (
    <section ref={ref} id="inicio" className={cn('relative', !semMovimento && 'h-[140svh]')}>
      <div className={cn('p-2 md:p-3', semMovimento ? 'h-svh min-h-[660px]' : 'sticky top-0 h-svh')}>
        <div className="relative isolate h-full overflow-hidden rounded-[22px] bg-[#0b0e0c] md:rounded-[32px]">
          <Aurora className="absolute inset-0 -z-10" />

          <motion.h1 className="pointer-events-none absolute inset-0 z-20">
            <motion.span style={semMovimento ? undefined : { x: paraEsquerda, scale: cresce }} className="absolute left-6 top-[172px] block md:left-[13%] md:top-[36%] md:portrait:left-[8%] md:portrait:top-[27%]">
              <Linhas linhas={ABERTURA.tituloInicio} atraso={0.2} />
            </motion.span>
            <motion.span style={semMovimento ? undefined : { x: paraDireita, scale: cresce }} className="absolute left-6 top-[264px] block md:left-[60%] md:top-[53%] md:portrait:left-[8%] md:portrait:top-[calc(27%+18.2vw)]">
              <Linhas linhas={ABERTURA.tituloFim} atraso={0.55} />
            </motion.span>
          </motion.h1>

          <motion.div style={semMovimento ? undefined : { opacity: some }} className="pointer-events-none absolute inset-0 z-20">
            <Entra atraso={1.3} className="absolute left-6 right-6 max-w-[290px] top-[84px] md:right-auto md:max-w-none md:left-1/2 md:top-[12.5%] md:-ml-[190px] md:w-[380px]">
              <Notificacoes />
            </Entra>

            <Entra atraso={0.9} className="absolute inset-x-6 top-[374px] md:inset-x-auto md:top-auto md:bottom-[49%] md:left-[60%] md:w-[min(32vw,430px)] md:portrait:bottom-auto md:portrait:left-[8%] md:portrait:top-[calc(27%+36.4vw+32px)] md:portrait:w-[56vw]">
              <p className="text-[13px] leading-[1.45] text-white [text-shadow:0_1px_12px_rgb(0_0_0/0.9)] md:text-[15px] md:portrait:text-[18px]">{ABERTURA.texto}</p>
            </Entra>

            <Entra atraso={0.8} className="pointer-events-auto absolute left-6 top-[434px] md:left-[13%] md:top-[73%] md:portrait:left-[8%] md:portrait:top-[calc(27%+36.4vw+110px)]">
              <Link to={ROTAS_SITE.demo} className="group flex h-12 items-center gap-5 rounded-full bg-white pl-6 pr-1.5 text-[14px] font-medium text-[#04210c]">
                {BOTOES.verDemo}
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[#8ccf1d] transition-transform duration-300 group-hover:rotate-45">
                  <ArrowUpRight size={17} />
                </span>
              </Link>
            </Entra>

            <Entra atraso={1.2} className="pointer-events-auto absolute inset-x-0 bottom-4 hidden justify-center md:flex">
              <nav aria-label="Seções" className="flex gap-1 rounded-2xl bg-white/[0.06] p-1.5 backdrop-blur-md">
                {MENU.map((item, i) => (
                  <a key={item.ancora} href={item.ancora} className={cn('flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] text-white/80 transition-colors hover:bg-white/10 hover:text-white', i === 0 && 'bg-white/10 text-white')}>
                    {i === 0 && <span className="h-1 w-1 rounded-full bg-[#a3e635]" />}
                    {item.rotulo}
                  </a>
                ))}
              </nav>
            </Entra>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function Linhas({ linhas, atraso }: { linhas: readonly string[]; atraso: number }) {
  return linhas.map((linha, i) => (
    <motion.span
      key={linha}
      className={cn('block whitespace-nowrap', TITULO)}
      initial={{ opacity: 0, y: 24, filter: 'blur(8px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.9, delay: atraso + i * 0.15, ease: SUAVE }}
    >
      {linha}{' '}
    </motion.span>
  ));
}

function Entra({ atraso, className, children }: { atraso: number; className: string; children: ReactNode }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: atraso, ease: SUAVE }}>
      {children}
    </motion.div>
  );
}
