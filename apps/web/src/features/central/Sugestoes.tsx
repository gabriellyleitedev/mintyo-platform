import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, MessageCircle, TrendingDown, TrendingUp, Wallet, type LucideIcon } from 'lucide-react';
import type { AiSuggestion } from '@/api/types';
import { useAssistente } from '@/features/assistente/AssistenteContext';
import { revelarAoRolar } from '@/utils/animations';

const card = 'rounded-[22px] bg-card border border-line';

const TOM: Record<AiSuggestion['tone'], string> = {
  bad: 'text-red-400 bg-red-500/12',
  warn: 'text-yellow-400 bg-yellow-400/12',
  good: 'text-marca bg-[#8ccf1d]/12',
};

const TIPO: Record<AiSuggestion['kind'], { rotulo: string; Icone: LucideIcon }> = {
  'cash-negative': { rotulo: 'Caixa', Icone: AlertTriangle },
  'cash-low': { rotulo: 'Caixa', Icone: Wallet },
  'expense-up': { rotulo: 'Gasto subiu', Icone: TrendingUp },
  'profit-down': { rotulo: 'Lucro', Icone: TrendingDown },
  'profit-up': { rotulo: 'Lucro', Icone: TrendingUp },
};

// O que a IA sugere: cada cartão diz o porquê e abre a conversa já com o assunto
export default function Sugestoes({ sugestoes }: { sugestoes: AiSuggestion[] }) {
  const { abrirChat } = useAssistente();

  return (
    <section aria-label="O que a IA sugere" className="flex flex-col gap-3 h-full min-w-0">
      <div className="flex items-baseline gap-2 px-1">
        <h2 className="text-[15px] font-medium text-fg">O que ela sugere</h2>
        <p className="text-xs text-fg-subtle truncate">· com o porquê de cada coisa</p>
      </div>

      {sugestoes.length === 0 ? (
        <motion.div {...revelarAoRolar(0)} className={`${card} flex-1 p-5 flex gap-3 items-start`}>
          <span className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-marca bg-[#8ccf1d]/12">
            <CheckCircle2 size={16} />
          </span>
          <div>
            <p className="text-[15px] font-semibold text-fg">Nada fora do normal</p>
            <p className="mt-0.5 text-xs text-fg-muted leading-snug">Caixa, gastos e lucro dentro do esperado. Quando algo mudar, aparece aqui.</p>
          </div>
        </motion.div>
      ) : (
        <ul className="flex-1 grid grid-cols-1 xl:grid-cols-2 gap-4">
          {sugestoes.map((s, n) => {
            const { rotulo, Icone } = TIPO[s.kind];
            return (
              <motion.li key={`${s.kind}-${s.title}`} {...revelarAoRolar(n)} className={`${card} p-4 flex flex-col gap-3 min-w-0`}>
                <div className="flex gap-3 items-start">
                  <span className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${TOM[s.tone]}`}>
                    <Icone size={16} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] text-fg-subtle">{rotulo}</p>
                    <p className="text-[15px] font-semibold text-fg leading-snug">{s.title}</p>
                    <p className="mt-0.5 text-xs text-fg-muted leading-snug">{s.detail}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => abrirChat(s.question)}
                  className="mt-auto self-start h-8 px-3 rounded-full bg-fg/[0.06] text-fg-muted text-xs font-medium inline-flex items-center gap-1.5 hover:text-fg hover:bg-fg/[0.1] transition-colors"
                >
                  <MessageCircle size={13} /> Perguntar à Mintyo
                </button>
              </motion.li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
