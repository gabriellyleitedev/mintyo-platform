import { motion } from 'framer-motion';
import { TrendingDown, TrendingUp } from 'lucide-react';
import type { JourneyMonth } from '@/api/types';
import { formatarCentavos } from '@/domain/dinheiro';
import { revelarAoRolar } from '@/utils/animations';
import { comSinal, mesExtenso } from './formato';

const card = 'rounded-[22px] bg-card border border-line';

type Motivo = JourneyMonth['drivers'][number];

/** "Entrou menos", "Saída subiu"...: o que aconteceu, curto (o valor fica à direita) */
function oQueHouve({ kind, effect }: Motivo) {
  if (kind === 'income') return effect > 0 ? 'Entrou mais' : 'Entrou menos';
  return effect > 0 ? 'Saída caiu' : 'Saída subiu';
}

/** As categorias que mais mexeram no resultado do mês escolhido, contra o mês anterior */
export function OQueMexeu({ mes, anterior, className = '' }: { mes: JourneyMonth; anterior: JourneyMonth | undefined; className?: string }) {
  const nome = mesExtenso(mes.month).split(' ')[0];
  return (
    <motion.section {...revelarAoRolar(1)} aria-label={`O que mexeu no saldo em ${nome}`} className={`${card} p-5 flex flex-col min-w-0 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-medium text-fg first-letter:uppercase">O que mexeu em {nome}</h2>
          <p className="text-xs text-fg-subtle mt-0.5">
            {anterior ? `Comparado a ${mesExtenso(anterior.month).split(' ')[0]}` : 'Seu primeiro mês'}{mes.closed ? '' : ' · até hoje'}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[11px] text-fg-subtle">Resultado</p>
          <p className={`text-sm font-semibold tabular-nums ${mes.result < 0 ? 'text-red-400' : 'text-fg'}`}>{comSinal(mes.result)}</p>
        </div>
      </div>

      {mes.drivers.length === 0 ? (
        <p className="mt-5 text-sm text-fg-muted">{mes.count === 0 ? 'Nenhum lançamento neste mês.' : 'Nada mudou em relação ao mês anterior.'}</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {mes.drivers.map((d, i) => {
            const ajudou = d.effect > 0;
            return (
              <motion.li
                key={`${mes.month}-${d.kind}-${d.category}`}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: i * 0.06 }}
                title={`${d.category}: ${formatarCentavos(d.before)} → ${formatarCentavos(d.now)}`}
                className="flex items-center gap-3 rounded-2xl bg-fg/[0.035] px-3 py-2.5 min-w-0"
              >
                <span className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${ajudou ? 'bg-[#8ccf1d]/12 text-marca' : 'bg-red-500/12 text-red-400'}`}>
                  {ajudou ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-fg truncate">{d.category}</p>
                  <p className="text-[11px] text-fg-subtle truncate">{oQueHouve(d)}</p>
                </div>
                <span className={`shrink-0 text-[13px] font-medium tabular-nums ${ajudou ? 'text-marca' : 'text-red-400'}`}>{comSinal(d.effect)}</span>
              </motion.li>
            );
          })}
        </ul>
      )}
    </motion.section>
  );
}
