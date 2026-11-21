import { motion } from 'framer-motion';

// Cursor de mouse que "usa" a Visão Geral sozinho (seção Produto), para o painel parecer um sistema
// em uso, em tempo real: passa pelo saldo.

const DURACAO = 14; // segundos por volta

// paradas do cursor: [x, y, momento (0 a 1)]
const PARADAS: [number, number, number][] = [
  [1350, 880, 0],
  [520, 300, 0.1], // saldo
  [520, 300, 0.2],
  [800, 352, 0.3], // "Resolver agora"
  [800, 352, 0.36],
  [560, 565, 0.46], // gráfico, da esquerda...
  [980, 520, 0.58], // ...para a direita
  [1235, 722, 0.7], // "Fale com a Treeyo"
  [1235, 722, 0.84],
  [1350, 880, 1],
];
// momentos dos cliques (no meio das paradas nos botões)
const CLIQUES = [0.33, 0.77];

const xs = PARADAS.map((p) => p[0]);
const ys = PARADAS.map((p) => p[1]);
const tempos = PARADAS.map((p) => p[2]);

// keyframes de um clique: parado em `repouso`, vai a `pico` no instante do clique
function pulsoNosCliques(repouso: number, pico: number) {
  const valores: number[] = [repouso];
  const momentos: number[] = [0];
  for (const c of CLIQUES) {
    valores.push(repouso, pico, repouso);
    momentos.push(c - 0.012, c, c + 0.04);
  }
  valores.push(repouso);
  momentos.push(1);
  return { valores, momentos };
}

const aperto = pulsoNosCliques(1, 0.82);
const onda = pulsoNosCliques(0, 1);

export default function CursorDemo({ ativo }: { ativo: boolean }) {
  const repete = { duration: DURACAO, repeat: Infinity, ease: 'easeInOut' as const };
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute left-0 top-0 z-30"
      initial={{ x: xs[0], y: ys[0] }}
      animate={ativo ? { x: xs, y: ys } : { x: xs[0], y: ys[0] }}
      transition={ativo ? { ...repete, times: tempos } : { duration: 0.6 }}
    >
      {/* onda do clique */}
      <motion.span
        className="absolute -left-6 -top-6 h-12 w-12 rounded-full border-2 border-[#3bfd72]"
        initial={{ opacity: 0, scale: 0 }}
        animate={ativo ? { opacity: onda.valores.map((v) => (v > 0 ? 0.9 : 0)), scale: onda.valores.map((v) => 0.3 + v * 0.9) } : { opacity: 0 }}
        transition={ativo ? { duration: DURACAO, repeat: Infinity, times: onda.momentos, ease: 'linear' } : undefined}
      />
      {/* a setinha (aperta um pouco no clique) */}
      <motion.svg
        width="28"
        height="28"
        viewBox="0 0 24 24"
        className="drop-shadow-[0_4px_10px_rgb(0_0_0/0.6)]"
        style={{ transformOrigin: '20% 20%' }}
        animate={ativo ? { scale: aperto.valores } : { scale: 1 }}
        transition={ativo ? { duration: DURACAO, repeat: Infinity, times: aperto.momentos, ease: 'linear' } : undefined}
      >
        <path d="M4 2.5 L4 19 L8.6 14.8 L11.6 21.2 L14.4 19.9 L11.5 13.6 L17.8 13.6 Z" fill="#ffffff" stroke="#0a0d0b" strokeWidth="1.3" strokeLinejoin="round" />
      </motion.svg>
    </motion.div>
  );
}
