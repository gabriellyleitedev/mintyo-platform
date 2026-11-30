import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import type { AiCenterDone } from '@/api/types';
import { formatarCentavos } from '@/domain/dinheiro';
import { formatarDataCurta } from '@/utils/formatters';
import { revelarAoRolar } from '@/utils/animations';

// O que a IA fez: o que ela lançou nos últimos 30 dias, sempre depois do "Confirmar" da pessoa
export default function FeitoPelaIA({ feito }: { feito: AiCenterDone }) {
  const vazio = feito.count === 0;

  return (
    <section aria-label="O que a IA fez" className="flex flex-col gap-3 h-full min-w-0">
      <div className="flex items-baseline gap-2 px-1">
        <Sparkles size={14} className="text-marca self-center" />
        <h2 className="text-[15px] font-medium text-fg">O que ela fez</h2>
        <p className="text-xs text-fg-subtle truncate">· nos últimos 30 dias</p>
      </div>

      <motion.div {...revelarAoRolar(0)} className="flex-1 relative overflow-hidden rounded-[22px] p-5 flex flex-col gap-4 cartao-invertido shadow-[0_16px_40px_-16px_var(--tema-sombra)]">
        <div>
          <p className="text-[38px] leading-none font-semibold tracking-tight tabular-nums">{feito.count}</p>
          <p className="mt-1.5 text-xs font-medium opacity-60">
            {feito.count === 1 ? 'lançamento feito pela Mintyo' : 'lançamentos feitos pela Mintyo'}
            {feito.allTime > feito.count && ` · ${feito.allTime} desde o começo`}
          </p>
        </div>

        {vazio ? (
          <p className="text-sm opacity-70 leading-snug">
            Fale o que entrou ou saiu e a Mintyo prepara o lançamento. Tocou em Confirmar, aparece aqui.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] opacity-60">Entradas</p>
                <p className="text-[15px] font-semibold tabular-nums">{formatarCentavos(feito.income)}</p>
              </div>
              <div>
                <p className="text-[11px] opacity-60">Saídas</p>
                <p className="text-[15px] font-semibold tabular-nums">{formatarCentavos(feito.expenses)}</p>
              </div>
            </div>
            <ul className="flex flex-col divide-y divide-[color-mix(in_srgb,var(--inv-texto)_12%,transparent)]">
              {feito.recent.map((d) => (
                <li key={d.id} className="py-2 flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate">
                    {d.category} <span className="opacity-50">· {formatarDataCurta(d.date)}</span>
                  </span>
                  <span className={`shrink-0 tabular-nums font-medium ${d.type === 'INCOME' ? 'text-marca' : ''}`}>
                    {d.type === 'INCOME' ? '+' : '−'}{formatarCentavos(d.amount)}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </motion.div>
    </section>
  );
}
