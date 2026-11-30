import { lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { CartaoTela } from '@/api/assistente';
import { useTheme } from '@/context/ThemeContext';
import { useAssistente, type ModoVoz } from './AssistenteContext';
import { CartaoNaTela } from './CartoesNaTela';
import { CartaoRascunho } from './Presenca';

const NucleoMintyo = lazy(() => import('./NucleoMintyo'));

const ROTULO: Record<ModoVoz, string> = {
  parado: '',
  acordando: 'Mintyo',
  cumprimentando: 'Mintyo',
  ouvindo: 'Ouvindo',
  pensando: 'Pensando',
  falando: 'Mintyo',
};

// Vidro que segue o tema: o painel aparece desfocado atrás e o centro ganha contraste para o globo e a legenda
const VIDRO = {
  escuro: {
    fundo: 'bg-[#030404]/50',
    centro: 'radial-gradient(42% 50% at 50% 42%, rgba(3,4,4,0.55) 0%, rgba(3,4,4,0.25) 60%, transparent 100%)',
    globo: 'escuro',
    cartao: 'hud',
  },
  claro: {
    fundo: 'bg-white/45',
    centro: 'radial-gradient(42% 50% at 50% 42%, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0.25) 60%, transparent 100%)',
    globo: 'claro',
    cartao: 'vidroClaro',
  },
} as const;

function Coluna({ cartoes, inicio, estilo }: { cartoes: CartaoTela[]; inicio: number; estilo: 'hud' | 'vidroClaro' }) {
  return (
    <div className="hidden lg:flex flex-col gap-4 w-full max-w-[300px]">
      <AnimatePresence>
        {cartoes.map((c, i) => <CartaoNaTela key={`${c.kind}-${inicio + i}`} c={c} estilo={estilo} ordem={inicio + i * 2} />)}
      </AnimatePresence>
    </div>
  );
}

// Conversa por voz em tela cheia: o núcleo no centro, a legenda embaixo e os cards que ela traz em volta.
// Quando ela vai mostrar uma página do painel, esta tela sai e a conversa segue na ilha do topo.
export default function Imersivo() {
  const { modo, legenda, encerrarVoz, cartoes, passeando, rascunhos, confirmar, descartar } = useAssistente();
  const { tema } = useTheme();
  const vidro = VIDRO[tema === 'light' ? 'claro' : 'escuro'];
  const aberto = modo !== 'parado' && !passeando;
  const esquerda = cartoes.filter((_, i) => i % 2 === 0);
  const direita = cartoes.filter((_, i) => i % 2 === 1);

  return createPortal(
    <AnimatePresence>
      {aberto && (
        <motion.div
          key="imersivo"
          role="dialog"
          aria-modal="true"
          aria-label="Conversa com a Mintyo"
          className="fixed inset-0 z-[95] overflow-y-auto text-fg"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
        >
          <div aria-hidden="true" className={`fixed inset-0 ${vidro.fundo} backdrop-blur-2xl backdrop-saturate-150`} />
          <div
            aria-hidden="true"
            className="fixed inset-0 pointer-events-none"
            style={{ background: `${vidro.centro}, radial-gradient(45% 45% at 50% 42%, rgba(140,207,29,0.08) 0%, transparent 70%)` }}
          />

          <button
            type="button"
            onClick={encerrarVoz}
            aria-label="Desligar o Assistente"
            className="fixed z-10 top-4 right-4 w-11 h-11 rounded-full flex items-center justify-center bg-fg/[0.08] text-fg-muted hover:text-fg hover:bg-fg/[0.14] transition-colors"
          >
            <X size={20} />
          </button>

          <div className="relative min-h-full flex flex-col items-center justify-center gap-6 px-4 py-16 lg:flex-row lg:gap-10 lg:px-10">
            <Coluna cartoes={esquerda} inicio={0} estilo={vidro.cartao} />

            <div className="flex flex-col items-center text-center w-full max-w-[520px] shrink-0">
              <motion.div layoutId="nucleo-mintyo" className="relative w-[min(54vh,82vw)] lg:w-[min(64vh,560px)] aspect-square">
                <Suspense fallback={null}>
                  <NucleoMintyo modo={modo} tema={vidro.globo} />
                </Suspense>
              </motion.div>
              <p className="mt-2 text-[11px] uppercase tracking-[0.16em] text-marca font-semibold">{ROTULO[modo]}</p>
              <p role="status" aria-live="polite" className="mt-2 min-h-[3.5rem] max-w-[480px] text-lg md:text-xl leading-snug text-fg">
                {legenda || (modo === 'ouvindo' ? 'Pode falar' : '')}
              </p>
              {rascunhos.length > 0 && (
                <div className="mt-4 w-full flex flex-col gap-2 text-left">
                  {rascunhos.map((r) => <CartaoRascunho key={r.id} r={r} aoConfirmar={() => confirmar(r.id)} aoDescartar={() => descartar(r.id)} />)}
                </div>
              )}
            </div>

            <Coluna cartoes={direita} inicio={1} estilo={vidro.cartao} />

            {/* Celular e tablet: os cards descem para baixo do núcleo */}
            {cartoes.length > 0 && (
              <div className="lg:hidden w-full max-w-xl grid grid-cols-1 sm:grid-cols-2 gap-3">
                <AnimatePresence>
                  {cartoes.map((c, i) => <CartaoNaTela key={`${c.kind}-${i}`} c={c} estilo={vidro.cartao} ordem={i} />)}
                </AnimatePresence>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
