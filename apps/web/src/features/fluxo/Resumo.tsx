import type { Forecast } from '@/api/types';
import { formatarCentavos } from '@/domain/dinheiro';
import { partesDoValor } from '@/features/saldo/formato';
import { dataCurta, dataPorExtenso } from './formato';

const Valor = ({ c, className = '' }: { c: number; className?: string }) => {
  const [inteiro, centavos] = partesDoValor(c);
  return <span className={className}>{inteiro}<span className="opacity-40">{centavos}</span></span>;
};

/** Faixa do topo: de quanto você tem hoje para quanto deve ter, e o que entra e sai até lá */
export function FaixaTopo({ f }: { f: Forecast }) {
  const menor = f.lowest;
  const caiu = menor.balance < f.balance;
  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-4 items-end">
      <div className="min-w-0">
        <p className="text-xs text-fg-muted">Saldo hoje</p>
        <p className="mt-1 text-[26px] xl:text-[30px] leading-none font-semibold tracking-tight text-fg tabular-nums truncate"><Valor c={f.balance} /></p>
      </div>
      <div className="min-w-0">
        <p className="text-xs text-fg-muted">Em {dataPorExtenso(f.until)}</p>
        <p className={`mt-1 text-[26px] xl:text-[30px] leading-none font-semibold tracking-tight tabular-nums truncate ${f.endBalance < 0 ? 'text-red-400' : 'text-fg'}`}><Valor c={f.endBalance} /></p>
      </div>
      <div className="min-w-0 col-span-2 lg:col-span-1">
        <p className="text-xs text-fg-muted">{caiu ? `Menor saldo, em ${dataCurta(menor.date)}` : 'Menor saldo: hoje mesmo'}</p>
        <p className={`mt-1 text-[26px] xl:text-[30px] leading-none font-semibold tracking-tight tabular-nums truncate ${menor.balance < 0 ? 'text-red-400' : 'text-fg'}`}><Valor c={menor.balance} /></p>
      </div>
      <p className="col-span-2 lg:col-span-3 text-sm text-fg-muted leading-relaxed">
        Até lá entram <span className="font-semibold text-marca tabular-nums">{formatarCentavos(f.income.total)}</span> e saem{' '}
        <span className="font-semibold text-fg tabular-nums">{formatarCentavos(f.expenses.total)}</span>, contando o que já está lançado, as contas que se repetem e a sua média.
      </p>
    </div>
  );
}
