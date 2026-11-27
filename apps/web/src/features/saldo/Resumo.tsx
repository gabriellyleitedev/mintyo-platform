import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, TrendingUp, Wallet, type LucideIcon } from 'lucide-react';
import type { Journey } from '@/api/types';
import { formatarCentavos } from '@/domain/dinheiro';
import { revelarAoRolar } from '@/utils/animations';
import { comSinal, dataExtensa, mesAno, mesExtenso, partesDoValor, plural } from './formato';

const umaCasa = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

/** Anel de progresso com o ícone no meio (como no modelo) */
export function Anel({ fracao, Icone }: { fracao: number; Icone: LucideIcon }) {
  const r = 17;
  const volta = 2 * Math.PI * r;
  const f = Math.min(Math.max(fracao, 0), 1);
  return (
    <span className="relative shrink-0 w-11 h-11 flex items-center justify-center">
      <svg aria-hidden="true" viewBox="0 0 40 40" className="absolute inset-0 -rotate-90">
        <circle cx="20" cy="20" r={r} fill="none" strokeWidth="3.5" className="stroke-fg/10" />
        <motion.circle
          cx="20" cy="20" r={r} fill="none" strokeWidth="3.5" strokeLinecap="round" stroke="#1fba11"
          strokeDasharray={volta}
          initial={{ strokeDashoffset: volta }}
          whileInView={{ strokeDashoffset: volta * (1 - f) }}
          viewport={{ once: true }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <span className="w-7 h-7 rounded-full bg-fg/[0.06] text-fg flex items-center justify-center"><Icone size={14} /></span>
    </span>
  );
}

function CartaoTopo({ ordem, Icone, fracao, rotulo, valor, detalhe }: { ordem: number; Icone: LucideIcon; fracao: number; rotulo: string; valor: ReactNode; detalhe: ReactNode }) {
  return (
    <motion.section {...revelarAoRolar(ordem)} aria-label={rotulo} className="rounded-[22px] bg-card border border-line p-4 md:p-5 flex flex-col gap-4 min-w-0">
      <div className="flex items-center gap-3 min-w-0">
        <Anel fracao={fracao} Icone={Icone} />
        <p className="text-sm text-fg-muted leading-tight">{rotulo}</p>
      </div>
      <div className="min-w-0">
        <p className="text-xl xl:text-[26px] leading-none font-semibold tracking-tight text-fg tabular-nums truncate">{valor}</p>
        <p className="mt-2 text-xs text-fg-subtle leading-snug line-clamp-2">{detalhe}</p>
      </div>
    </motion.section>
  );
}

const Valor = ({ c }: { c: number }) => {
  const [inteiro, centavos] = partesDoValor(c);
  return <>{inteiro}<span className="text-fg-subtle">{centavos}</span></>;
};

/** Os 3 cartões do topo: saldo, reserva e o mês atual */
export function CartoesTopo({ j }: { j: Journey }) {
  const proxima = j.milestones.find((m) => m.reached === null && m.target !== null);
  const atual = j.months[j.months.length - 1];
  const { monthsCovered, next } = j.reserve;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <CartaoTopo
        ordem={0}
        Icone={Wallet}
        fracao={proxima?.target ? j.balance / proxima.target : 1}
        rotulo="Saldo hoje"
        valor={<Valor c={j.balance} />}
        detalhe={<><span className={j.growth >= 0 ? 'text-marca' : 'text-red-400'}>{comSinal(j.growth)}</span> desde {dataExtensa(j.start)}</>}
      />
      <CartaoTopo
        ordem={1}
        Icone={ShieldCheck}
        fracao={(monthsCovered ?? 0) / 6}
        rotulo="Reserva"
        valor={monthsCovered === null ? '—' : <>{umaCasa.format(monthsCovered)} <span className="text-sm font-normal text-fg-muted">{monthsCovered >= 0.95 && monthsCovered < 1.05 ? 'mês' : 'meses'}</span></>}
        detalhe={monthsCovered === null ? 'Aparece quando houver saídas' : next ? `Faltam ${formatarCentavos(next.missing)} para ${plural(next.months, 'mês', 'meses')}` : 'Reserva completa'}
      />
      <CartaoTopo
        ordem={2}
        Icone={TrendingUp}
        fracao={atual.income > 0 ? atual.result / atual.income : 0}
        rotulo="Resultado do mês"
        valor={<span className={atual.result < 0 ? 'text-red-400' : ''}>{comSinal(atual.result)}</span>}
        detalhe={`${formatarCentavos(atual.income)} entraram em ${mesExtenso(atual.month).split(' ')[0]}`}
      />
    </div>
  );
}

/** Tons de cinza do mosaico, do mais claro ao mais escuro (como no modelo) */
const TONS = ['bg-fg/[0.13]', 'bg-fg/[0.09]', 'bg-fg/[0.06]', 'bg-fg/[0.04]'];

function Peca({ tom, rotulo, valor, detalhe, className = '', ordem }: { tom: string; rotulo: string; valor: ReactNode | null; detalhe: string; className?: string; ordem: number }) {
  return (
    <motion.div {...revelarAoRolar(ordem)} className={`${tom} rounded-[20px] p-4 flex flex-col justify-between gap-3 min-w-0 ${className}`}>
      <p className="text-xs text-fg-muted truncate">{rotulo}</p>
      <div className="min-w-0">
        <p className={`font-semibold tracking-tight tabular-nums truncate ${valor !== null ? 'text-lg xl:text-xl text-fg' : 'text-sm text-fg-subtle'}`}>{valor ?? 'Em breve'}</p>
        <p className="mt-0.5 text-[11px] text-fg-subtle truncate">{detalhe}</p>
      </div>
    </motion.div>
  );
}

const AGUARDANDO = 'quando o 1º mês fechar';

/** Linha de baixo do mosaico: as conquistas em peças cinza */
export function Pecas({ j }: { j: Journey }) {
  const a = j.achievements;
  const constancia = a.weeksWithEntries / a.totalWeeks;
  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 md:gap-4">
      <Peca ordem={0} tom={TONS[0]} rotulo="Melhor mês" valor={a.bestMonth && comSinal(a.bestMonth.result)} detalhe={a.bestMonth ? mesAno(a.bestMonth.month) : AGUARDANDO} className="min-h-[118px]" />
      <Peca ordem={1} tom={TONS[1]} rotulo="Média por mês" valor={a.averageResult !== null ? comSinal(a.averageResult) : null} detalhe={a.averageResult !== null ? `em ${plural(a.closedMonths, 'mês fechado', 'meses fechados')}` : AGUARDANDO} />
      <Peca
        ordem={2}
        tom={TONS[2]}
        rotulo="Meses no positivo"
        valor={a.closedMonths > 0 ? plural(a.streak, 'mês', 'meses') : null}
        detalhe={a.closedMonths === 0 ? AGUARDANDO : a.recordStreak > a.streak ? `recorde: ${plural(a.recordStreak, 'mês', 'meses')}` : a.streak > 0 ? 'é o seu recorde' : 'o último mês fechou no negativo'}
      />
      {/* Duas pecinhas empilhadas, como "Income / Outcome" no modelo */}
      <div className="flex flex-col gap-3 md:gap-4 min-w-0">
        <motion.div {...revelarAoRolar(3)} className={`${TONS[3]} rounded-[16px] px-4 py-2.5 flex-1 min-w-0`}>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-[11px] text-fg-muted">Constância</p>
            <p className="text-sm font-semibold text-fg tabular-nums">{Math.round(constancia * 100)}%</p>
          </div>
          <div className="mt-1.5 h-1 rounded-full listrado-grafico overflow-hidden" role="progressbar" aria-label="Semanas com lançamento" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(constancia * 100)}>
            <div className="h-full rounded-full bg-[#1fba11]" style={{ width: `${Math.round(constancia * 100)}%` }} />
          </div>
        </motion.div>
        <motion.div {...revelarAoRolar(4)} className={`${TONS[3]} rounded-[16px] px-4 py-2.5 flex-1 min-w-0`}>
          <p className="text-[11px] text-fg-muted">Pior mês <span className="text-fg-subtle">· {a.worstMonth ? mesAno(a.worstMonth.month) : 'com 2 meses fechados'}</span></p>
          <p className="mt-0.5 text-sm font-semibold text-fg tabular-nums truncate">{a.worstMonth ? comSinal(a.worstMonth.result) : '—'}</p>
        </motion.div>
      </div>
    </div>
  );
}
