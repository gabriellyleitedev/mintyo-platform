import { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowDownLeft, CircleCheck, Gauge } from 'lucide-react';
import { PRODUTO } from '@/site/textos';
import TituloSecao, { Destaque } from '@/site/componentes/TituloSecao';
import { useFundoCoberto } from '@/site/componentes/fundoCoberto';
import TelaPainel from '@/site/componentes/TelaPainel';
import TelaPainelCelular from '@/site/componentes/TelaPainelCelular';
import CursorDemo from '@/site/componentes/CursorDemo';

// Tamanhos em que as telas foram desenhadas (são escaladas para caber)
const PAINEL = { largura: 1536, altura: 960 };
const CELULAR_LARGURA = 250;
const SUAVE = [0.16, 1, 0.3, 1] as const;
const ICONES = { entrada: ArrowDownLeft, das: CircleCheck, limite: Gauge };

// Seção "Produto": o sistema em uso, quase em tempo real.
export default function Produto() {
  const ref = useRef<HTMLDivElement>(null);
  const parado = !!useReducedMotion();
  const coberto = useFundoCoberto();
  const naTela = useInView(ref, { amount: 0.25 }) && !coberto;

  // rolagem: 0 quando o palco aparece embaixo, 1 quando chega ao meio da tela
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start end', 'center center'] });
  const inclinacao = useTransform(p, [0, 1], [16, 0]);
  const escala = useTransform(p, [0, 1], [0.94, 1]);
  const sobe = useTransform(p, [0, 1], [80, 0]);
  // notificações saem de trás da borda esquerda do painel; o celular entra pela direita
  const avisosX = useTransform(p, [0.35, 1], [140, 0]);
  const avisosOpacidade = useTransform(p, [0.35, 0.75], [0, 1]);
  const celularX = useTransform(p, [0.3, 1], [-120, 0]);
  const celularY = useTransform(p, [0.3, 1], [140, 0]);
  const celularOpacidade = useTransform(p, [0.3, 0.7], [0, 1]);

  // escalas: a Visão Geral cabe na moldura; o celular no espaço dele
  const molduraRef = useRef<HTMLDivElement>(null);
  const celularRef = useRef<HTMLDivElement>(null);
  const [escalas, setEscalas] = useState({ painel: 0, celular: 0 });
  useEffect(() => {
    const moldura = molduraRef.current;
    const celular = celularRef.current;
    if (!moldura || !celular) return;
    const medir = () => setEscalas({ painel: moldura.clientWidth / PAINEL.largura, celular: celular.clientWidth / CELULAR_LARGURA });
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(moldura);
    obs.observe(celular);
    return () => obs.disconnect();
  }, []);

  // as notificações chegam uma de cada vez, na primeira vez que a seção aparece
  const viuUmaVez = useInView(ref, { amount: 0.4, once: true });

  return (
    <section id="produto" className="relative isolate overflow-hidden pb-24 pt-24 md:pb-32 md:pt-44">
      <TituloSecao etiqueta={PRODUTO.etiqueta} subtitulo={PRODUTO.subtitulo} className="px-6">
        {PRODUTO.titulo} <Destaque>{PRODUTO.tituloDestaque}</Destaque>
      </TituloSecao>

      <div
        ref={ref}
        className="relative mx-auto mt-16 max-w-7xl px-4 pb-[26%] md:mt-24 md:px-6 md:pb-0"
        style={{ perspective: 1600 }}
      >
        {/* luz verde suave atrás do topo do painel */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[70%] -translate-y-[38%] bg-[radial-gradient(50%_55%_at_50%_55%,rgb(31_186_17/0.22),transparent_75%)]"
        />

        {/* o painel vivo: sobe e sai da inclinação; a base some no fundo */}
        <motion.div
          style={parado ? undefined : { y: sobe, rotateX: inclinacao, scale: escala, transformOrigin: '50% 0%' }}
          className="relative mx-auto w-[86%] [mask-image:linear-gradient(to_bottom,black_70%,transparent_100%)] md:w-[70%]"
        >
          <div className="rounded-[16px] border border-white/10 bg-white/[0.03] p-1.5 shadow-[0_50px_120px_-40px_rgb(0_0_0/0.9)] md:rounded-[28px] md:p-2.5">
            <div
              ref={molduraRef}
              role="img"
              aria-label="Visão Geral do painel da Treeyo: saldo atual, Fila Inteligente, lembretes e evolução do saldo"
              className="relative overflow-hidden rounded-[11px] bg-[#0b0f0c] md:rounded-[20px]"
              style={{ height: PAINEL.altura * escalas.painel }}
            >
              {escalas.painel > 0 && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute left-0 top-0 origin-top-left"
                  style={{ width: PAINEL.largura, height: PAINEL.altura, transform: `scale(${escalas.painel})` }}
                >
                  <TelaPainel ativo={naTela} parado={parado} />
                  {!parado && <CursorDemo ativo={naTela} />}
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* notificações saindo do painel pela esquerda (tablet e computador) */}
        <motion.ul
          aria-label="Avisos da Treeyo"
          style={parado ? undefined : { x: avisosX, opacity: avisosOpacidade }}
          className="absolute left-[3%] top-[20%] z-10 hidden w-[21%] max-w-[260px] flex-col gap-2.5 md:flex"
        >
          {PRODUTO.avisos.map((aviso, i) => {
            const Icone = ICONES[aviso.tipo];
            return (
              <motion.li
                key={aviso.titulo}
                initial={parado ? false : { opacity: 0, y: 14, scale: 0.96 }}
                animate={viuUmaVez || parado ? { opacity: 1, y: 0, scale: 1 } : undefined}
                transition={{ duration: 0.7, delay: 0.5 + i * 0.45, ease: SUAVE }}
                className="flex items-start gap-3 rounded-2xl border border-white/10 bg-[#111512]/95 p-3 shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_24px_50px_-16px_rgb(0_0_0/0.85)] lg:p-3.5"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-[#1fba11]/15 text-[#2ad81a]">
                  <Icone className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[12px] font-semibold text-white lg:text-[13px]">{aviso.titulo}</span>
                    <span className="shrink-0 text-[10px] text-white/40">{aviso.quando}</span>
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-white/60 lg:text-[12px]">{aviso.texto}</span>
                </span>
              </motion.li>
            );
          })}
        </motion.ul>

        {/* celular com a versão mobile, entrando pela direita */}
        <motion.div
          ref={celularRef}
          style={parado ? undefined : { x: celularX, y: celularY, opacity: celularOpacidade }}
          className="absolute right-0 top-[20%] z-10 w-[28%] max-w-[230px] md:right-[5%] md:top-[10%] md:w-[17%]"
        >
          {escalas.celular > 0 && (
            <div aria-hidden className="pointer-events-none origin-top-left" style={{ width: CELULAR_LARGURA, transform: `scale(${escalas.celular})` }}>
              <TelaPainelCelular ativo={naTela} parado={parado} />
            </div>
          )}
        </motion.div>
      </div>
    </section>
  );
}
