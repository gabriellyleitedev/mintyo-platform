import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useInView, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { CalendarCheck, Gauge, Wallet } from 'lucide-react';
import { RECURSOS as R } from '@/site/textos';
import { Etiqueta } from '@/site/componentes/TituloSecao';
import { cascata, sobe } from '@/site/componentes/animacoes';
import Contagem from '@/site/componentes/Contagem';
import { useContagem } from '@/site/componentes/usarContagem';
import { formatarMoeda } from '@/utils/formatters';
import { cn } from '@/site/componentes/cn';

const SUAVE = [0.16, 1, 0.3, 1] as const;

const GRAO =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E\")";

const FUNDOS = [
  'radial-gradient(60% 50% at 20% 15%, #6f8f3a 0%, transparent 70%), radial-gradient(50% 45% at 85% 35%, #3d5a1c 0%, transparent 70%), radial-gradient(70% 60% at 50% 100%, #1c2a08 0%, transparent 75%), radial-gradient(30% 25% at 70% 70%, #a7c973 0%, transparent 70%), #121a0c',
  'radial-gradient(45% 40% at 25% 25%, #8ccf1d 0%, transparent 70%), radial-gradient(55% 50% at 80% 20%, #4d7c0f 0%, transparent 70%), radial-gradient(60% 55% at 40% 85%, #1c2a08 0%, transparent 72%), radial-gradient(30% 30% at 85% 75%, #6b9a2a 0%, transparent 70%), #111909',
  'radial-gradient(55% 45% at 75% 20%, #5f9e6a 0%, transparent 70%), radial-gradient(50% 50% at 20% 40%, #2f5c3a 0%, transparent 72%), radial-gradient(70% 55% at 55% 100%, #12261a 0%, transparent 75%), radial-gradient(28% 24% at 30% 80%, #86b98c 0%, transparent 70%), #0e1912',
];

function useComputador() {
  const consulta = '(min-width: 1024px)';
  const [sim, setSim] = useState(() => typeof window !== 'undefined' && window.matchMedia(consulta).matches);
  useEffect(() => {
    const m = window.matchMedia(consulta);
    const mudou = () => setSim(m.matches);
    m.addEventListener('change', mudou);
    return () => m.removeEventListener('change', mudou);
  }, []);
  return sim;
}

export default function Recursos() {
  const ref = useRef<HTMLElement>(null);
  const semMovimento = !!useReducedMotion();
  const computador = useComputador();
  const prende = computador && !semMovimento;
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  return (
    <section id="recursos" ref={ref} className={cn('relative px-6', prende ? 'h-[220vh]' : 'pb-10 pt-28 md:pt-36')}>
      <div className={cn('mx-auto max-w-6xl', prende && 'sticky top-0 flex flex-col pb-4 pt-[92px]')}>
        <motion.div
          variants={cascata}
          initial="oculto"
          whileInView="visivel"
          viewport={{ once: true, amount: 0.5 }}
          className="grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-end"
        >
          <div>
            <motion.div variants={sobe}><Etiqueta claro>{R.etiqueta}</Etiqueta></motion.div>
            <motion.h2 variants={sobe} className="mt-6 max-w-2xl lg:[@media(max-height:760px)]:mt-3 lg:[@media(max-height:760px)]:text-[38px] text-[34px] font-medium leading-[1.08] tracking-[-0.03em] text-[#101512] text-balance md:text-[50px]">
              {R.titulo} {R.tituloDestaque}
            </motion.h2>
          </div>
          <motion.p variants={sobe} className="max-w-md text-lg leading-relaxed text-[#59625c] lg:justify-self-end">
            {R.subtitulo}
          </motion.p>
        </motion.div>

        <div className="mt-12 grid gap-10 md:gap-16 lg:[@media(max-height:780px)]:mt-4 lg:mt-8 lg:grid-cols-3 lg:gap-6">
          {R.itens.map((item, i) => (
            <Pilar key={item.titulo} indice={i} titulo={item.titulo} texto={item.texto} progresso={prende ? scrollYProgress : null} parado={semMovimento} />
          ))}
        </div>
      </div>
    </section>
  );
}

interface PilarProps {
  indice: number;
  titulo: string;
  texto: string;
  progresso: MotionValue<number> | null;
  parado: boolean;
}

const LEQUE = [-10, 2, 11] as const;
const PERSPECTIVA = [
  { rotateY: -12, scale: 0.97 },
  { rotateY: -12, scale: 1.06, originY: 0.9 },
  { rotateY: -12, scale: 0.97 },
] as const;
const SUBIDA = [0, 0.2];
const ABERTURA = [0.2, 0.46];

function Pilar({ indice, titulo, texto, progresso, parado }: PilarProps) {
  const reserva = useMotionValue(1); // usado quando a seção não fica presa
  const p = progresso ?? reserva;
  const colunas = 1 - indice;
  const x = useTransform(p, ABERTURA, [`calc(${colunas * 100}% + ${colunas * 24}px)`, 'calc(0% + 0px)']);
  const y = useTransform(p, SUBIDA, [`${55 + indice * 4}vh`, '0vh']);
  const giro = useTransform(p, ABERTURA, [LEQUE[indice], 0]);
  const zoom = useTransform(p, [0, 0.45], [1.3, 1]);
  const textoOpacidade = useTransform(p, [0.34, 0.48], [0, 1]);

  const [chegou, setChegou] = useState(parado);
  useMotionValueEvent(p, 'change', (v) => { if (v >= SUBIDA[1]) setChegou(true); });
  const caixaRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: chegada } = useScroll({ target: caixaRef, offset: ['start end', 'start 0.35'] });
  const lado = indice % 2 ? 1 : -1;
  const xSolto = useTransform(chegada, [0, 1], [`${lado * 28}%`, '0%']);
  const giroSolto = useTransform(chegada, [0, 1], [lado * 12, 0]);
  const visto = useInView(caixaRef, { once: true, amount: 0.35 });
  const ativo = progresso ? chegou : visto || parado;

  return (
    <div ref={caixaRef} className="md:grid md:grid-cols-[1fr_1.15fr] md:items-center md:gap-10 lg:flex lg:flex-col lg:items-stretch">
      <motion.div className="lg:min-h-[140px]" style={progresso ? { opacity: textoOpacidade } : undefined}>
        <p className="font-mono text-sm text-[#4d7c0f]">[{indice + 1}]</p>
        <h3 className="mt-2 text-xl font-medium text-[#101512]">{titulo}</h3>
        <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-[#59625c]">{texto}</p>
      </motion.div>

      <motion.div
        data-cabecalho-escuro
        className="relative mb-6 mt-6 md:mt-0 lg:mb-0 lg:mt-3 lg:[@media(max-height:780px)]:mt-1"
        style={progresso ? { x, y, rotate: giro, zIndex: indice === 1 ? 2 : 1, willChange: 'transform' } : parado ? undefined : { x: xSolto, rotate: giroSolto }}
        initial={progresso || parado ? false : { opacity: 0 }}
        whileInView={progresso ? undefined : { opacity: 1 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.6, ease: SUAVE }}
      >
        <motion.div
          className="relative p-[6%] lg:p-4 lg:[@media(max-height:780px)]:p-2.5"
          style={progresso ? { ...PERSPECTIVA[indice], transformPerspective: 900 } : undefined}
          animate={parado ? undefined : { y: [0, -10, 0], rotate: [0, indice % 2 ? -0.8 : 0.8, 0] }}
          transition={{ duration: 5 + indice * 0.7, delay: indice * 0.9, repeat: Infinity, ease: 'easeInOut' }}
        >
          <div className="absolute inset-0 overflow-hidden rounded-[28px] shadow-[0_30px_60px_-30px_rgb(16_21_18/0.45)]">
            <motion.div
              aria-hidden
              className="absolute -inset-6"
              style={{ background: FUNDOS[indice], scale: progresso ? zoom : undefined }}
            />
            <div aria-hidden className="absolute inset-0 opacity-[0.18] mix-blend-overlay" style={{ backgroundImage: GRAO }} />
          </div>
          <div className="relative h-full">
            {indice === 0 && <CartaoMes ativo={ativo} parado={parado} />}
            {indice === 1 && <CartaoLimite ativo={ativo} parado={parado} />}
            {indice === 2 && <CartaoContas ativo={ativo} parado={parado} />}
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}

interface CartaoProps { ativo: boolean; parado: boolean }

function Vidro({ icone, titulo, ativo, parado, escuro, children }: CartaoProps & { icone: ReactNode; titulo: string; escuro?: boolean; children: ReactNode }) {
  return (
    <motion.div
      initial={parado ? false : { opacity: 0, y: 70 }}
      animate={ativo ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: 1, ease: SUAVE }}
      className={cn(
        'h-full overflow-hidden rounded-[22px] border p-5 lg:[@media(max-height:780px)]:p-4 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.15),0_30px_60px_-20px_rgb(0_0_0/0.55)]',
        escuro ? 'border-white/10 bg-[#111512]' : 'border-white/20 bg-[#0b0f0c]/55'
      )}
    >
      <div className="flex items-center gap-2 text-[15px] font-medium">
        <span className="text-white/80">{icone}</span>
        {titulo}
        <span className="ml-auto flex gap-1">
          <i className="h-1.5 w-1.5 rounded-full bg-white/70" /><i className="h-1.5 w-1.5 rounded-full bg-white/30" />
        </span>
      </div>
      {children}
    </motion.div>
  );
}

function Numero({ valor, legenda }: { valor: ReactNode; legenda: string }) {
  return (
    <>
      <p className="mt-4 lg:[@media(max-height:780px)]:mt-2 lg:[@media(max-height:780px)]:text-[28px] whitespace-nowrap text-[34px] font-semibold leading-none tracking-[-0.03em]">{valor}</p>
      <p className="mt-2 text-[14px] text-white/70">{legenda}</p>
    </>
  );
}

function Linhas({ itens, ativo, parado }: CartaoProps & { itens: { nome: string; valor: string }[] }) {
  return (
    <ul className="mt-4 lg:[@media(max-height:780px)]:mt-2 divide-y divide-white/10 border-t border-white/10 text-[14px]">
      {itens.map((item, i) => (
        <motion.li
          key={item.nome}
          className="flex justify-between gap-3 py-2 lg:[@media(max-height:780px)]:py-1.5"
          initial={{ opacity: parado ? 1 : 0, x: parado ? 0 : 12 }}
          animate={ativo || parado ? { opacity: 1, x: 0 } : undefined}
          transition={{ duration: 0.6, delay: 0.6 + i * 0.12, ease: SUAVE }}
        >
          <span className="text-white/70">{item.nome}</span>
          <span className="whitespace-nowrap font-semibold">{item.valor}</span>
        </motion.li>
      ))}
    </ul>
  );
}

function CartaoMes({ ativo, parado }: CartaoProps) {
  const { entradas, formas } = R.mes;
  const total = useContagem(entradas, ativo, parado);

  return (
    <Vidro icone={<Wallet className="h-4 w-4" />} titulo="Visão do mês" ativo={ativo} parado={parado}>
      <Numero valor={<Contagem valor={total} formato={(v) => `R$ ${Math.round(v / 1000)} mil`} />} legenda="entraram em novembro" />
      <Linhas ativo={ativo} parado={parado} itens={formas.map((f) => ({ nome: f.nome, valor: formatarMoeda(f.valor) }))} />
    </Vidro>
  );
}

function CartaoLimite({ ativo, parado }: CartaoProps) {
  const { titulo, margem, legenda, dados } = R.resultado;
  const pct = useContagem(margem, ativo, parado, 2);

  return (
    <Vidro icone={<Gauge className="h-4 w-4" />} titulo={titulo} ativo={ativo} parado={parado}>
      <Numero valor={<Contagem valor={pct} formato={(v) => `${Math.round(v)}%`} />} legenda={legenda} />
      <Linhas ativo={ativo} parado={parado} itens={dados.map((d) => ({ nome: d.rotulo, valor: d.valor }))} />
    </Vidro>
  );
}

function CartaoContas({ ativo, parado }: CartaoProps) {
  const { aPagar, proximas } = R.contas;
  const valor = useContagem(aPagar, ativo, parado);

  return (
    <Vidro icone={<CalendarCheck className="h-4 w-4" />} titulo="Contas do mês" ativo={ativo} parado={parado}>
      <Numero valor={<Contagem valor={valor} formato={formatarMoeda} />} legenda="a pagar nos próximos 7 dias" />
      <Linhas ativo={ativo} parado={parado} itens={proximas.map((c) => ({ nome: `${c.nome} · ${c.quando}`, valor: formatarMoeda(c.valor) }))} />
    </Vidro>
  );
}
