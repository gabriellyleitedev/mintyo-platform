import { motion } from 'framer-motion';
import { ArrowDownToLine } from 'lucide-react';
import type { Forecast } from '@/api/types';
import { formatarCentavos } from '@/domain/dinheiro';
import { partesDoValor } from '@/features/saldo/formato';
import { Anel } from '@/features/saldo/Resumo';
import { revelarAoRolar } from '@/utils/animations';
import { dataCurta } from './formato';

const Valor = ({ c, className = '' }: { c: number; className?: string }) => {
  const [inteiro, centavos] = partesDoValor(c);
  return <span className={className}>{inteiro}<span className="opacity-40">{centavos}</span></span>;
};

/** Faixa do topo: de quanto você tem hoje para quanto deve ter, e o que entra e sai até lá */
export function FaixaTopo({ f }: { f: Forecast }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-[auto_auto_minmax(0,1fr)] gap-x-8 gap-y-4 items-end">
      <div className="min-w-0">
        <p className="text-xs text-fg-muted">Saldo hoje</p>
        <p className="mt-1 text-[26px] xl:text-[30px] leading-none font-semibold tracking-tight text-fg tabular-nums truncate"><Valor c={f.balance} /></p>
      </div>
      <div className="min-w-0">
        <p className="text-xs text-fg-muted">Em {dataCurta(f.until)}</p>
        <p className={`mt-1 text-[26px] xl:text-[30px] leading-none font-semibold tracking-tight tabular-nums truncate ${f.endBalance < 0 ? 'text-red-400' : 'text-fg'}`}><Valor c={f.endBalance} /></p>
      </div>
      <p className="col-span-2 lg:col-span-1 text-sm text-fg-muted leading-relaxed">
        Até lá entram <span className="font-semibold text-marca tabular-nums">{formatarCentavos(f.income.total)}</span> e saem{' '}
        <span className="font-semibold text-fg tabular-nums">{formatarCentavos(f.expenses.total)}</span>, contando o que já está lançado, as contas que se repetem e a sua média.
      </p>
    </div>
  );
}

const card = 'rounded-[22px] bg-card border border-line p-4 md:p-5 flex flex-col min-w-0';

/** O cartão da esquerda: o ponto mais apertado do caixa */
export function CartoesLado({ f }: { f: Forecast }) {
  const menor = f.lowest;
  const caiu = menor.balance < f.balance;

  return (
    <div className="grid grid-cols-1 gap-4">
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

    </div>
  );
}
