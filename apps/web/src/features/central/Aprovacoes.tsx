import { motion } from 'framer-motion';
import { ArrowDownLeft, ArrowUpRight, Check, CheckCircle2, PiggyBank, type LucideIcon } from 'lucide-react';
import type { AiApproval } from '@/api/types';
import { useLancamentos } from '@/context/LancamentosContext';
import { formatarCentavos } from '@/domain/dinheiro';
import { useAssistente } from '@/features/assistente/AssistenteContext';
import { CartaoRascunho } from '@/features/assistente/Presenca';
import { statusDoTipo } from '@/types/lancamento';
import { formatarDataCurta } from '@/utils/formatters';
import { revelarAoRolar } from '@/utils/animations';

const card = 'rounded-[22px] bg-card border border-line';

const TIPO: Record<AiApproval['kind'], { Icone: LucideIcon; cor: string; acao: string }> = {
  receive: { Icone: ArrowDownLeft, cor: 'text-marca bg-[#8ccf1d]/12', acao: 'Já recebi' },
  pay: { Icone: ArrowUpRight, cor: 'text-red-400 bg-red-500/12', acao: 'Já paguei' },
  invest: { Icone: PiggyBank, cor: 'text-sky-400 bg-sky-400/12', acao: 'Já investi' },
};

function quando(a: AiApproval, hoje: string) {
  if (a.daysLate > 0) return a.daysLate === 1 ? 'venceu ontem' : `venceu há ${a.daysLate} dias`;
  return a.date === hoje ? 'vence hoje' : `vence ${formatarDataCurta(a.date)}`;
}

// O que espera a pessoa: os lançamentos que a IA preparou e as contas atrasadas ou da semana
export default function Aprovacoes({ aprovacoes, hoje }: { aprovacoes: AiApproval[]; hoje: string }) {
  const { rascunhos, confirmar, descartar } = useAssistente();
  const { lancamentos, atualizarLancamento } = useLancamentos();
  const total = rascunhos.length + aprovacoes.length;

  const marcarFeito = (id: string) => {
    const l = lancamentos.find((x) => x.id === id);
    if (l) atualizarLancamento({ ...l, status: statusDoTipo(l.tipo, true) });
  };

  return (
    <section aria-label="Esperando você" className="flex flex-col gap-3 min-w-0">
      <div className="flex items-baseline gap-2 px-1">
        <h2 className="text-[15px] font-medium text-fg">Esperando você</h2>
        <p className="text-xs text-fg-subtle truncate">· {total === 0 ? 'nada pendente' : `${total} ${total === 1 ? 'item' : 'itens'} para aprovar`}</p>
      </div>

      {rascunhos.map((r) => (
        <CartaoRascunho key={r.id} r={r} aoConfirmar={() => confirmar(r.id)} aoDescartar={() => descartar(r.id)} />
      ))}

      {total === 0 && (
        <motion.div {...revelarAoRolar(0)} className={`${card} p-5 flex gap-3 items-start`}>
          <span className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-marca bg-[#8ccf1d]/12">
            <CheckCircle2 size={16} />
          </span>
          <div>
            <p className="text-[15px] font-semibold text-fg">Tudo em dia</p>
            <p className="mt-0.5 text-xs text-fg-muted leading-snug">Nenhuma conta atrasada e nada vence nos próximos 7 dias.</p>
          </div>
        </motion.div>
      )}

      {aprovacoes.length > 0 && (
        <motion.ul {...revelarAoRolar(0)} className={`${card} divide-y divide-line`}>
          {aprovacoes.map((a) => {
            const { Icone, cor, acao } = TIPO[a.kind];
            return (
              <li key={a.id} className="p-3.5 flex items-center gap-3">
                <span className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${cor}`}>
                  <Icone size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-medium text-fg truncate">{a.category}</p>
                  <p className={`text-xs truncate ${a.daysLate > 0 ? 'text-red-400' : 'text-fg-subtle'}`}>
                    {quando(a, hoje)} · {a.account}
                  </p>
                </div>
                <p className="shrink-0 text-sm font-semibold text-fg tabular-nums">{formatarCentavos(a.amount)}</p>
                <button
                  type="button"
                  onClick={() => marcarFeito(a.id)}
                  aria-label={`${acao}: ${a.category}, ${formatarCentavos(a.amount)}`}
                  className="shrink-0 h-9 px-3 rounded-full bg-fg/[0.06] text-fg text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-fg/[0.1] transition-colors"
                >
                  <Check size={14} /> <span className="hidden sm:inline">{acao}</span>
                </button>
              </li>
            );
          })}
        </motion.ul>
      )}
    </section>
  );
}
