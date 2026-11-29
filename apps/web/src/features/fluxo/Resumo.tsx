import { motion } from 'framer-motion';
import { ArrowDownToLine, ShieldCheck } from 'lucide-react';
import type { CertaintyTotals, Forecast } from '@/api/types';
import { formatarCentavos } from '@/domain/dinheiro';
import { partesDoValor } from '@/features/saldo/formato';
import { Anel } from '@/features/saldo/Resumo';
import { revelarAoRolar } from '@/utils/animations';
import { dataCurta, mesExtensoDe } from './formato';

const Valor = ({ c, className = '' }: { c: number; className?: string }) => {
  const [inteiro, centavos] = partesDoValor(c);
  return <span className={className}>{inteiro}<span className="opacity-40">{centavos}</span></span>;
};

/** Barra de certeza: confirmado (cheio), provável (meio-tom) e estimado (listrado), como as barras do topo do modelo */
function BarraCerteza({ rotulo, t }: { rotulo: string; t: CertaintyTotals }) {
  const total = Math.max(t.total, 1);
  const partes = [
    { chave: 'Confirmado', valor: t.confirmed, classe: 'bg-fg' },
    { chave: 'Provável', valor: t.probable, classe: 'bg-fg/40' },
    { chave: 'Estimado', valor: t.estimated, classe: 'listrado-grafico' },
  ];
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs text-fg-muted">{rotulo}</p>
        <p className="text-sm font-semibold text-fg tabular-nums truncate">{formatarCentavos(t.total)}</p>
      </div>
      <div className="mt-2 h-2 rounded-full overflow-hidden flex gap-[2px] bg-fg/[0.04]" role="img" aria-label={`${rotulo}: ${partes.map((p) => `${p.chave.toLowerCase()} ${formatarCentavos(p.valor)}`).join(', ')}`}>
        {partes.map((p) => p.valor > 0 && (
          <motion.span
            key={p.chave}
            className={`h-full rounded-full ${p.classe}`}
            initial={{ width: 0 }}
            animate={{ width: `${(p.valor / total) * 100}%` }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          />
        ))}
      </div>
    </div>
  );
}

/** Faixa do topo (como "Total balance / Daily spend / Daily revenue" do modelo) */
export function FaixaTopo({ f }: { f: Forecast }) {
  const variacao = f.days.length > 0 ? Math.round((f.days[f.days.length - 1].high - f.days[f.days.length - 1].low) / 2) : 0;
  return (
    <div className="grid grid-cols-2 lg:grid-cols-[auto_auto_minmax(0,1fr)_minmax(0,1fr)] gap-x-8 gap-y-5 items-start">
      <div className="min-w-0">
        <p className="text-xs text-fg-muted">Saldo hoje</p>
        <p className="mt-1 text-[26px] xl:text-[30px] leading-none font-semibold tracking-tight text-fg tabular-nums truncate"><Valor c={f.balance} /></p>
      </div>
      <div className="min-w-0">
        <p className="text-xs text-fg-muted">Em {dataCurta(f.until)}</p>
        <p className={`mt-1 text-[26px] xl:text-[30px] leading-none font-semibold tracking-tight tabular-nums truncate ${f.endBalance < 0 ? 'text-red-400' : 'text-fg'}`}><Valor c={f.endBalance} /></p>
        {variacao > 0 && <p className="mt-1 text-[11px] text-fg-subtle tabular-nums">pode variar {formatarCentavos(variacao)} para mais ou menos</p>}
      </div>
      <BarraCerteza rotulo="Entra" t={f.income} />
      <BarraCerteza rotulo="Sai" t={f.expenses} />
      <div className="col-span-2 lg:col-start-3 lg:col-span-2 -mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-fg-subtle">
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-fg" /> Confirmado: já lançado</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-fg/40" /> Provável: conta que se repete</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full listrado-grafico" /> Estimado: pela sua média</span>
      </div>
    </div>
  );
}

const card = 'rounded-[22px] bg-card border border-line p-4 md:p-5 flex flex-col min-w-0';

/** Os três cartões da esquerda (como Total sales / orders / visitors no modelo) */
export function CartoesLado({ f }: { f: Forecast }) {
  const menor = f.lowest;
  const caiu = menor.balance < f.balance;
  const a = f.accuracy;
  const maiorPlacar = a ? Math.max(Math.abs(a.predicted), Math.abs(a.actual), 1) : 1;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-4">
      <motion.section {...revelarAoRolar(0)} aria-label="Menor saldo" className={card}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-fg-subtle">{caiu ? dataCurta(menor.date) : 'hoje'}</p>
            <p className="mt-3 text-sm text-fg-muted">Menor saldo</p>
          </div>
          <Anel fracao={f.balance > 0 ? Math.max(menor.balance, 0) / f.balance : 0} Icone={ArrowDownToLine} />
        </div>
        <p className={`mt-1 text-xl xl:text-2xl font-semibold tracking-tight tabular-nums truncate ${menor.balance < 0 ? 'text-red-400' : 'text-fg'}`}><Valor c={menor.balance} /></p>
        <p className="mt-1 text-[11px] text-fg-subtle leading-snug">{caiu ? `o ponto mais apertado até ${dataCurta(f.until)}` : 'o saldo não cai abaixo de hoje'}</p>
      </motion.section>

      <motion.section {...revelarAoRolar(1)} aria-label="Certeza da previsão" className={card}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-fg-subtle">{f.horizon === 180 ? '6 meses' : `${f.horizon} dias`}</p>
            <p className="mt-3 text-sm text-fg-muted">Certeza</p>
          </div>
          <Anel fracao={f.confidence / 100} Icone={ShieldCheck} />
        </div>
        <p className="mt-1 text-xl xl:text-2xl font-semibold tracking-tight text-fg tabular-nums">{f.confidence}%</p>
        <p className="mt-1 text-[11px] text-fg-subtle leading-snug">do que se move já está lançado ou se repete todo mês</p>
      </motion.section>

      <motion.section {...revelarAoRolar(2)} aria-label="Placar de acerto" className={card}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-fg-subtle">{a ? mesExtensoDe(a.month) : 'último mês'}</p>
            <p className="mt-3 text-sm text-fg-muted">Placar de acerto</p>
            <p className="mt-1 text-xl xl:text-2xl font-semibold tracking-tight text-fg tabular-nums">{a ? `${a.percent}%` : '—'}</p>
          </div>
          {a && (
            // Previsto (listrado) contra o real (verde), como as barrinhas do modelo
            <div className="shrink-0 h-[70px] flex items-end gap-1.5" role="img" aria-label={`Previsto ${formatarCentavos(a.predicted)}, real ${formatarCentavos(a.actual)}`}>
              <span className="w-5 rounded-lg listrado-grafico" style={{ height: `${Math.max((Math.abs(a.predicted) / maiorPlacar) * 100, 14)}%` }} />
              <span className="w-5 rounded-lg bg-[#8ccf1d]" style={{ height: `${Math.max((Math.abs(a.actual) / maiorPlacar) * 100, 14)}%` }} />
            </div>
          )}
        </div>
        <p className="mt-1 text-[11px] text-fg-subtle leading-snug">
          {a ? `Previu ${formatarCentavos(a.predicted)}, foi ${formatarCentavos(a.actual)}` : 'Aparece quando houver um mês inteiro de histórico'}
        </p>
      </motion.section>
    </div>
  );
}
