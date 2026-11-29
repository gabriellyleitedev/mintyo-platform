import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import type { ModoVoz } from './AssistenteContext';
import { lerFaixas, lerNivel } from './nivel';

// Neon vivo do Assistente. Ao ligar, um clarão acende a tela inteira e sobe até o topo; ali a luz fica,
// girando em verde → limão, com ondas que seguem o tom da voz (grave no meio, agudo indo para os cantos).
// Só giro, escala e transparência animam (desfoque animado travava).
const TOPO =
  'linear-gradient(to bottom, #000, transparent var(--aura)),' +
  'radial-gradient(45px 190px at 0 0, #000, transparent), radial-gradient(45px 190px at 100% 0, #000, transparent)';

const CORES = 'conic-gradient(from 0deg, #8ccf1d, #b5ec4a, #d9f99d, #a3e635, #5f9e0f, #a3e635, #b5ec4a, #8ccf1d)';

export const FAIXAS = 9;

// Onde nasce cada onda (x, y em % da tela) e qual faixa de tom ela segue: espelhada a partir do meio do topo
const ONDAS: { x: number; y: number; faixa: number }[] = [
  { x: 50, y: 0, faixa: 0 },
  ...[1, -1].flatMap((lado) => [
    ...[1, 2, 3, 4, 5].map((n) => ({ x: 50 + lado * n * 9, y: 0, faixa: n })),
    { x: lado === 1 ? 100 : 0, y: 0, faixa: 6 },
    { x: lado === 1 ? 100 : 0, y: 12, faixa: 7 },
    { x: lado === 1 ? 100 : 0, y: 26, faixa: 8 },
  ]),
];

export default function Aura({ modo }: { modo: ModoVoz }) {
  const luz = useRef<HTMLDivElement>(null);
  const giro = useRef<HTMLDivElement>(null);
  const ondas = useRef<(HTMLDivElement | null)[]>([]);
  const animacao = useRef<Animation | null>(null);
  const calmo = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (calmo || !giro.current) return;
    animacao.current = giro.current.animate(
      [{ transform: 'translate(-50%, -50%) rotate(0turn)' }, { transform: 'translate(-50%, -50%) rotate(1turn)' }],
      { duration: 9000, iterations: Infinity },
    );
    return () => animacao.current?.cancel();
  }, [calmo]);

  // Pensando: gira mais rápido
  useEffect(() => {
    if (animacao.current) animacao.current.playbackRate = modo === 'pensando' ? 3.2 : 1;
  }, [modo]);

  // A cada quadro: lê a voz e mexe a luz (sem re-render)
  useEffect(() => {
    let quadro = 0;
    let suave = 0;
    const suaves = new Array<number>(FAIXAS).fill(0);
    const falando = modo === 'falando' || modo === 'cumprimentando';
    const loop = (t: number) => {
      const nivel = lerNivel();
      const faixas = lerFaixas(FAIXAS, modo === 'ouvindo');
      // Algumas vozes não avisam cada palavra: um ritmo de fala de fundo garante o movimento
      const ritmo = falando ? 0.18 * Math.abs(Math.sin(t / 170) * Math.sin(t / 530)) : 0;
      const respira = modo === 'pensando' ? 0.08 * Math.sin(t / 260) : 0.04 * Math.sin(t / 900);
      suave += (Math.min(0.6, 0.28 + respira + ritmo * 0.55 + nivel * 0.3) - suave) * 0.18;
      if (luz.current) luz.current.style.opacity = String(suave);

      for (let f = 0; f < FAIXAS; f++) {
        const fundo = falando ? ritmo * Math.abs(Math.sin(t / 240 + f * 0.9)) : modo === 'pensando' ? 0.15 + 0.15 * Math.sin(t / 220 - f * 0.7) : 0;
        // Sobe rápido e desce devagar, como um medidor de som
        const alvo = Math.min(1, faixas[f] + fundo);
        suaves[f] += (alvo - suaves[f]) * (alvo > suaves[f] ? 0.45 : 0.08);
      }
      ONDAS.forEach((o, i) => {
        const el = ondas.current[i];
        if (!el) return;
        const v = suaves[o.faixa];
        el.style.opacity = String(Math.min(0.38, v * 0.5));
        el.style.transform = `translate(-50%, -50%) scale(${0.5 + v * 0.6})`;
      });
      quadro = requestAnimationFrame(loop);
    };
    quadro = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(quadro);
  }, [modo]);

  return (
    <motion.div
      aria-hidden="true"
      className="fixed inset-0 z-[95] pointer-events-none overflow-hidden [--aura:55px] md:[--aura:90px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* Acordando: a borda acende e a luz sobe pelas laterais até o topo */}
      {!calmo && (
        <>
          <motion.div
            className="absolute inset-0"
            style={{ boxShadow: 'inset 0 0 80px 18px rgba(140,207,29,0.35), inset 0 0 20px 3px rgba(196,242,106,0.28)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0] }}
            transition={{ duration: 1.1, times: [0, 0.3, 1], ease: 'easeInOut' }}
          />
          <motion.div
            className="absolute inset-x-0 top-0 h-[45vh]"
            style={{
              background: 'linear-gradient(to right, rgba(163,230,53,0.5), rgba(140,207,29,0.07) 20%, rgba(140,207,29,0.02) 50%, rgba(140,207,29,0.07) 80%, rgba(163,230,53,0.5))',
              maskImage: 'linear-gradient(to bottom, transparent, #000 45%, #000 55%, transparent)',
              WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 45%, #000 55%, transparent)',
            }}
            initial={{ y: '110vh', opacity: 0 }}
            animate={{ y: '-30vh', opacity: [0, 1, 1, 0] }}
            transition={{ delay: 0.25, duration: 1.15, ease: [0.4, 0, 0.2, 1], opacity: { delay: 0.25, duration: 1.15, times: [0, 0.15, 0.8, 1] } }}
          />
        </>
      )}

      {/* A luz do topo, que fica enquanto o Assistente está ligado */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: calmo ? 0 : 1, duration: 0.7 }} className="absolute inset-0">
        <div ref={luz} className="absolute inset-0 overflow-hidden" style={{ maskImage: TOPO, WebkitMaskImage: TOPO, opacity: 0 }}>
          <div
            ref={giro}
            className="absolute left-1/2 top-1/2 w-[170vmax] h-[170vmax]"
            style={{ background: CORES, filter: 'blur(36px) saturate(1.3)', transform: 'translate(-50%, -50%)' }}
          />
        </div>
        {/* Ondas: grave = verde, agudo = limão */}
        {ONDAS.map((o, i) => (
          <div
            key={i}
            ref={(el) => { ondas.current[i] = el; }}
            className="absolute w-[24vmin] h-[16vmin] rounded-full"
            style={{
              left: `${o.x}%`,
              top: `${o.y}%`,
              opacity: 0,
              background: `radial-gradient(closest-side, ${o.faixa < 3 ? 'rgba(140,207,29,0.6)' : o.faixa < 6 ? 'rgba(163,230,53,0.55)' : 'rgba(196,242,106,0.5)'}, transparent)`,
            }}
          />
        ))}
      </motion.div>
    </motion.div>
  );
}
