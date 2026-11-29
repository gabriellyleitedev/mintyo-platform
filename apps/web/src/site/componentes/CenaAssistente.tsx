import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Mic } from 'lucide-react';
import MarcaMintyo from '@/site/componentes/MarcaMintyo';
import { CENA_ASSISTENTE as C } from '@/site/textos';

// Cena da seção Produto: a assistente da Mintyo em estilo HUD, sem tela de sistema.
// O reator no centro reage à voz, a conversa aparece em legendas e os números surgem em volta, em ciclo.
// Desenhada em 1200 x 640 (larga) ou 600 x 820 (compacta: celular e iPad em pé); a seção escala para caber.

type Passo = 'parado' | 'acordando' | 'oi' | 'ouvindo' | 'pensando' | 'mostrando' | 'respondendo' | 'fim';

// Quanto cada passo dura (ms); depois do "fim" recomeça
const DURACAO: Record<Passo, number> = {
  parado: 1000, acordando: 1300, oi: 2300, ouvindo: 2900, pensando: 1200, mostrando: 2400, respondendo: 4300, fim: 1500,
};
const ORDEM = Object.keys(DURACAO) as Passo[];
const depois = (a: Passo, b: Passo) => ORDEM.indexOf(a) >= ORDEM.indexOf(b);

const BARRAS = 72;

// Larga: números dos lados do reator. Compacta: reator em cima, números lado a lado embaixo, letras maiores.
const LAYOUT = {
  larga: {
    centro: { x: 600, y: 230 },
    numeros: [
      { x: 150, y: 120, largura: 230, ponta: { x: 470, y: 175 }, fim: { x: 380, y: 152 } },
      { x: 850, y: 120, largura: 230, ponta: { x: 730, y: 175 }, fim: { x: 850, y: 152 } },
      { x: 880, y: 300, largura: 230, ponta: { x: 735, y: 285 }, fim: { x: 880, y: 332 } },
    ],
    conversa: 430, vista: '0 0 1200 640', rotulo: 'text-[11px]', valor: 'text-[19px]', voce: 'text-[17px]', fala: 'text-[22px] max-w-[760px]', botao: 'text-[14px]',
  },
  compacta: {
    centro: { x: 300, y: 200 },
    numeros: [
      { x: 6, y: 400, largura: 190, ponta: { x: 230, y: 320 }, fim: { x: 101, y: 400 } },
      { x: 205, y: 400, largura: 190, ponta: { x: 300, y: 335 }, fim: { x: 300, y: 400 } },
      { x: 404, y: 400, largura: 190, ponta: { x: 370, y: 320 }, fim: { x: 499, y: 400 } },
    ],
    conversa: 540, vista: '0 0 600 820', rotulo: 'text-[15px]', valor: 'text-[24px]', voce: 'text-[24px]', fala: 'text-[29px] max-w-[580px]', botao: 'text-[20px]',
  },
};

function Reator({ vivo, rapido, aceso, centro }: { vivo: boolean; rapido: boolean; aceso: boolean; centro: { x: number; y: number } }) {
  return (
    <div className="absolute" style={{ left: centro.x - 160, top: centro.y - 160, width: 320, height: 320 }}>
      {/* halo verde atrás, mais forte quando há voz */}
      <motion.div
        className="absolute -inset-24 rounded-full"
        style={{ background: 'radial-gradient(closest-side, rgb(140 207 29 / 0.45), rgb(140 207 29 / 0.12) 55%, transparent)' }}
        animate={{ opacity: aceso ? (vivo ? [0.65, 1, 0.75, 1, 0.65] : 0.6) : 0.18, scale: vivo ? [1, 1.06, 1, 1.04, 1] : 1 }}
        transition={{ duration: 1.6, repeat: vivo ? Infinity : 0 }}
      />
      <svg viewBox="0 0 320 320" className="absolute inset-0">
        {Array.from({ length: BARRAS }, (_, i) => {
          const a = (i / BARRAS) * Math.PI * 2 - Math.PI / 2;
          const x = 160 + Math.cos(a) * 118, y = 160 + Math.sin(a) * 118;
          // espelhado: o grave em cima e embaixo, o agudo nas laterais (como a voz de verdade)
          const pico = 1.8 + Math.abs(Math.sin(a)) * 1.6;
          return (
            <motion.line
              key={i}
              x1={x} y1={y} x2={160 + Math.cos(a) * 128} y2={160 + Math.sin(a) * 128}
              stroke="#b5ec4a" strokeWidth="2.2" strokeLinecap="round"
              style={{ transformOrigin: `${x}px ${y}px` }}
              animate={vivo ? { scale: [1, pico, 1.2, pico * 0.8, 1], opacity: [0.55, 1, 0.7, 1, 0.55] } : { scale: 1, opacity: aceso ? 0.55 : 0.2 }}
              transition={vivo ? { duration: 0.7 + (i % 6) * 0.11, repeat: Infinity, ease: 'easeInOut', delay: (i % 9) * 0.04 } : { duration: 0.4 }}
            />
          );
        })}
      </svg>
      <motion.svg viewBox="0 0 320 320" className="absolute inset-0" animate={{ rotate: 360 }} transition={{ duration: rapido ? 3 : 14, repeat: Infinity, ease: 'linear' }}>
        <circle cx="160" cy="160" r="104" fill="none" stroke="#8ccf1d" strokeOpacity={aceso ? 0.75 : 0.3} strokeWidth="1.2" strokeDasharray="3 7 22 7" />
      </motion.svg>
      <motion.svg viewBox="0 0 320 320" className="absolute inset-0" animate={{ rotate: -360 }} transition={{ duration: rapido ? 2.2 : 20, repeat: Infinity, ease: 'linear' }}>
        <circle cx="160" cy="160" r="92" fill="none" stroke="#b5ec4a" strokeOpacity={aceso ? 0.4 : 0.15} strokeWidth="1" strokeDasharray="1 5" />
      </motion.svg>
      {/* núcleo de vidro com a logo verde */}
      <div
        className="absolute left-1/2 top-1/2 grid h-[150px] w-[150px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-white/[0.04] backdrop-blur-xl"
        style={{ boxShadow: 'inset 0 2px 0 rgb(255 255 255 / 0.25), inset 0 -18px 36px -20px rgb(0 0 0 / 0.6), 0 0 60px rgb(140 207 29 / 0.35)' }}
      >
        <motion.span animate={{ opacity: aceso ? 1 : 0.5 }} className="text-[#8ccf1d] drop-shadow-[0_0_18px_rgb(140_207_29/0.8)]">
          <MarcaMintyo className="h-14 w-14" />
        </motion.span>
      </div>
    </div>
  );
}

// Texto que vai aparecendo letra por letra (a fala sendo reconhecida)
function Digitando({ texto, ms }: { texto: string; ms: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setN((v) => (v >= texto.length ? v : v + 1)), ms / texto.length);
    return () => clearInterval(t);
  }, [texto, ms]);
  return <>{texto.slice(0, n)}</>;
}

const VIDRO = 'border border-white/15 bg-white/[0.05] backdrop-blur-xl shadow-[inset_0_1.5px_0_rgb(255_255_255/0.22),0_20px_50px_rgb(0_0_0/0.4)]';

export default function CenaAssistente({ ativo, parado, compacta = false }: { ativo: boolean; parado: boolean; compacta?: boolean }) {
  const L = compacta ? LAYOUT.compacta : LAYOUT.larga;
  const CENTRO = L.centro;
  const [passo, setPasso] = useState<Passo>(parado ? 'respondendo' : 'parado');

  // Avança sozinha enquanto a seção está na tela; com "reduzir movimento", fica parada no final
  useEffect(() => {
    if (parado || !ativo) return;
    const t = setTimeout(() => setPasso(ORDEM[(ORDEM.indexOf(passo) + 1) % ORDEM.length]), DURACAO[passo]);
    return () => clearTimeout(t);
  }, [passo, ativo, parado]);

  const aceso = passo !== 'parado' && passo !== 'fim';
  const vivo = passo === 'oi' || passo === 'ouvindo' || passo === 'respondendo';
  const numeros = (depois(passo, 'mostrando') && passo !== 'fim') || parado;
  const voce = passo === 'ouvindo' || passo === 'pensando' || passo === 'mostrando';
  const treeyo = passo === 'oi' ? C.oi : passo === 'respondendo' ? C.resposta : null;

  return (
    <div className="relative h-full w-full font-sans text-white">
      {/* clarão de "acordei" quando liga */}
      <AnimatePresence>
        {passo === 'acordando' && (
          <motion.div
            key="clarao"
            className="pointer-events-none absolute rounded-full"
            style={{ left: CENTRO.x - 280, top: CENTRO.y - 280, width: 560, height: 560, border: '2px solid rgb(163 230 53 / 0.6)' }}
            initial={{ scale: 0.4, opacity: 0.9 }} animate={{ scale: 1.6, opacity: 0 }} exit={{ opacity: 0 }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
          />
        )}
      </AnimatePresence>

      <Reator vivo={vivo} rapido={passo === 'pensando'} aceso={aceso} centro={CENTRO} />

      {/* números do HUD, ligados ao reator por linhas finas */}
      <svg className="pointer-events-none absolute inset-0" viewBox={L.vista}>
        {L.numeros.map((pos, i) => {
          return (
            <motion.path
              key={i}
              d={`M${pos.ponta.x},${pos.ponta.y} L${pos.fim.x},${pos.fim.y}`}
              stroke="#8ccf1d" strokeOpacity="0.55" strokeWidth="1" fill="none" strokeDasharray="2 4"
              initial={false}
              animate={{ pathLength: numeros ? 1 : 0, opacity: numeros ? 1 : 0 }}
              transition={{ duration: 0.5, delay: parado ? 0 : i * 0.55 }}
            />
          );
        })}
      </svg>
      {C.numeros.map((n, i) => (
        <motion.div
          key={n.rotulo}
          className={`absolute rounded-2xl px-4 py-3 ${VIDRO}`}
          style={{ left: L.numeros[i].x, top: L.numeros[i].y, width: L.numeros[i].largura }}
          initial={false}
          animate={numeros ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 10, scale: 0.96 }}
          transition={{ duration: 0.5, delay: parado ? 0 : 0.25 + i * 0.55 }}
        >
          <p className={`${L.rotulo} font-semibold uppercase leading-tight tracking-[0.1em] text-[#b5ec4a]/80`}>{n.rotulo}</p>
          <p className={`mt-1 ${L.valor} font-semibold leading-tight`}>{n.valor}</p>
        </motion.div>
      ))}

      {/* a conversa, em legendas de vidro */}
      <div className="absolute inset-x-0 flex flex-col items-center gap-3 px-3" style={{ top: L.conversa }}>
        <AnimatePresence mode="popLayout">
          {voce && (
            <motion.p
              key="voce"
              className={`max-w-[640px] rounded-[28px] px-6 py-3 text-center ${L.voce} text-white/90 ${VIDRO}`}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            >
              <span className="mr-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/50">Você</span>
              {passo === 'ouvindo' ? <Digitando texto={C.pedido} ms={2200} /> : C.pedido}
            </motion.p>
          )}
          {treeyo && (
            <motion.p
              key={treeyo}
              className={`${L.fala} text-center font-light leading-snug text-white`}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            >
              {treeyo}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* o botão que liga tudo */}
      <div className="absolute inset-x-0 bottom-2 flex justify-center">
        <div className="flex items-center">
          <span className={`rounded-l-2xl bg-gradient-to-r from-[#8ccf1d] to-[#5f9e0f] px-5 py-3 ${L.botao} font-medium shadow-[0_0_25px_rgb(140_207_29/0.4)]`}>
            {aceso ? 'Ouvindo você' : 'Fale com a Mintyo'}
          </span>
          <motion.span
            animate={{ backgroundColor: aceso ? '#8ccf1d' : '#0f1f12', boxShadow: aceso ? '0 0 34px rgb(140 207 29 / 1)' : '0 0 18px rgb(140 207 29 / 0.6)' }}
            className="grid h-[46px] w-[48px] place-items-center rounded-r-2xl border-l border-white/10"
          >
            <Mic className={`h-[18px] w-[18px] ${aceso ? 'text-white' : 'text-[#a3e635]'}`} />
          </motion.span>
        </div>
      </div>
    </div>
  );
}
