import { motion } from 'framer-motion';
import { ChevronRight, Users } from 'lucide-react';
import type { ContactSummary } from '../../../../api/src/domain/bills';
import { dataISOParaBR } from '@/domain/datas';
import { formatarCentavos } from '@/domain/dinheiro';

/** Clientes (quem te paga) ou fornecedores (a quem você paga), com o que está em aberto e o que já foi */
export default function Contatos({ lista, clientes, aoEscolher }: { lista: ContactSummary[]; clientes: boolean; aoEscolher: (nome: string) => void }) {
  if (!lista.length) {
    return (
      <div className="rounded-[22px] bg-card border border-line p-8 text-center">
        <span className="mx-auto w-12 h-12 rounded-full bg-fg/[0.06] text-fg-muted flex items-center justify-center">
          <Users size={22} />
        </span>
        <p className="mt-3 text-sm text-fg-muted">
          {clientes
            ? 'Ainda sem clientes. Ao lançar uma entrada, diga de qual cliente veio (ou peça para a Mintyo).'
            : 'Ainda sem fornecedores. Ao lançar uma saída, diga para quem foi.'}
        </p>
      </div>
    );
  }

  return (
    <ul className="grid gap-2 md:grid-cols-2">
      {lista.map((c, i) => {
        const aberto = clientes ? c.receivable : c.payable;
        const feito = clientes ? c.received : c.paid;
        return (
          <motion.li key={c.name} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.03 }}>
            <button
              type="button"
              onClick={() => aoEscolher(c.name)}
              className="w-full text-left rounded-2xl bg-card border border-line p-3.5 flex items-center gap-3 hover:border-fg/20 transition-colors group"
            >
              <span
                aria-hidden="true"
                className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-sm font-semibold ${clientes ? 'bg-[#8ccf1d]/12 text-marca' : 'bg-fg/[0.06] text-fg-muted'}`}
              >
                {c.name.charAt(0).toLocaleUpperCase('pt-BR')}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-fg truncate">{c.name}</p>
                <p className="text-xs text-fg-subtle truncate">
                  {c.lastDate ? `${clientes ? 'Recebido' : 'Pago'} ${formatarCentavos(feito)} · último em ${dataISOParaBR(c.lastDate)}` : clientes ? 'Ainda não pagou nada' : 'Ainda não recebeu nada'}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className={`text-sm font-semibold tabular-nums ${aberto ? 'text-fg' : 'text-fg-subtle'}`}>{aberto ? formatarCentavos(aberto) : 'em dia'}</p>
                {c.overdue > 0 && <p className="text-[11px] text-red-400 tabular-nums">{formatarCentavos(c.overdue)} atrasado</p>}
              </div>
              <ChevronRight size={16} className="text-fg-subtle group-hover:text-fg shrink-0" />
            </button>
          </motion.li>
        );
      })}
    </ul>
  );
}
