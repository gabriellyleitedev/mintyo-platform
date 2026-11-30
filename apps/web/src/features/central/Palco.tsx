import { lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import { MessageCircle, Mic } from 'lucide-react';
import type { AiCenter } from '@/api/types';
import { useTheme } from '@/context/ThemeContext';
import { useAssistente } from '@/features/assistente/AssistenteContext';

// O Three.js só carrega quando o núcleo aparece: não pesa o resto do app
const NucleoMintyo = lazy(() => import('@/features/assistente/NucleoMintyo'));

function resumo(c: AiCenter, rascunhos: number) {
  const atencao = c.approvals.length + rascunhos + c.suggestions.filter((s) => s.tone !== 'good').length;
  const titulo = atencao === 0 ? 'Tudo em dia por aqui' : `${atencao} ${atencao === 1 ? 'coisa pede' : 'coisas pedem'} sua atenção`;
  const linha = c.done.count > 0
    ? `Nos últimos 30 dias, a Mintyo lançou ${c.done.count} ${c.done.count === 1 ? 'movimentação' : 'movimentações'} para você.`
    : 'Fale o que entrou ou saiu e a Mintyo prepara o lançamento.';
  return { titulo, linha };
}

// Topo da Central: o núcleo da Mintyo solto na página, o resumo em uma frase e os botões para falar ou escrever.
// Ao falar, o núcleo sai daqui e cresce para a tela cheia (mesmo layoutId do Imersivo).
export default function Palco({ c }: { c: AiCenter }) {
  const { modo, ativarVoz, abrirChat, rascunhos, passeando } = useAssistente();
  const { tema } = useTheme();
  const { titulo, linha } = resumo(c, rascunhos.length);
  const imersivo = modo !== 'parado' && !passeando;

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 160, damping: 24 }}
      aria-label="Núcleo da Mintyo"
      className="relative flex flex-col items-center text-center"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 w-[min(640px,120%)] aspect-square"
        style={{ background: 'radial-gradient(closest-side, color-mix(in srgb, var(--tema-fg) 7%, transparent), transparent)' }}
      />

      <div className="relative w-[min(460px,86vw,60vh)] aspect-square -mb-4">
        {!imersivo && (
          <motion.div layoutId="nucleo-mintyo" className="absolute inset-0">
            <Suspense fallback={null}>
              <NucleoMintyo modo={modo} tema={tema === 'light' ? 'claro' : 'escuro'} />
            </Suspense>
          </motion.div>
        )}
      </div>

      <h2 className="relative text-xl md:text-2xl font-medium text-fg tracking-tight">{titulo}</h2>
      <p className="relative mt-1.5 max-w-md text-sm text-fg-muted">{linha}</p>

      <div className="relative mt-5 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={ativarVoz}
          aria-pressed={modo !== 'parado'}
          className="h-10 px-4 rounded-full bg-brand text-brand-ink text-sm font-semibold inline-flex items-center gap-2 hover:bg-brand-strong transition-colors"
        >
          <Mic size={16} /> {modo !== 'parado' ? 'Desligar' : 'Fale com a Mintyo'}
        </button>
        <button
          type="button"
          onClick={() => abrirChat()}
          className="h-10 px-4 rounded-full bg-fg/[0.06] text-fg text-sm font-medium inline-flex items-center gap-2 hover:bg-fg/[0.1] transition-colors"
        >
          <MessageCircle size={16} /> Escrever
        </button>
      </div>
    </motion.section>
  );
}
