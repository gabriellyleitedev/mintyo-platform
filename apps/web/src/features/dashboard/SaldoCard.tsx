import { Link } from 'react-router-dom';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { formatarCentavos } from '@/domain/dinheiro';
import { ROUTES } from '@/constants/navigation';
import type { ResumoFinanceiro } from './useResumoFinanceiro';

interface SaldoCardProps {
  resumo: ResumoFinanceiro;
}

export default function SaldoCard({ resumo }: SaldoCardProps) {
  const { saldo, variacaoMes, temLancamentos } = resumo;
  const subiu = variacaoMes >= 0;

  return (
    <div className="w-full rounded-2xl bg-card border border-line relative overflow-hidden backdrop-blur-xl shadow-2xl sm:grid sm:grid-cols-2">
      <div className="absolute -top-10 -left-10 w-40 h-40 bg-[#8ccf1d]/20 rounded-full blur-3xl pointer-events-none" />
      <div className="relative z-10 p-4 min-w-0">
        <p className="text-fg-muted text-sm mb-1">Saldo atual</p>
        <h2 className={`text-3xl md:text-4xl font-bold tracking-tighter truncate ${saldo < 0 ? 'text-red-400' : 'text-fg'}`}>
          {formatarCentavos(saldo)}
        </h2>

        {temLancamentos ? (
          <div className={`flex items-center gap-2 mt-2 text-sm font-medium ${subiu ? 'text-marca' : 'text-red-400'}`}>
            {subiu ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
            <span>{subiu ? '+' : '−'}{formatarCentavos(Math.abs(variacaoMes))} este mês</span>
          </div>
        ) : (
          <Link to={ROUTES.lancamento} className="inline-flex mt-2 text-sm font-medium text-marca hover:underline">
            Registre seu primeiro lançamento →
          </Link>
        )}
      </div>

      {temLancamentos && (
        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-1 sm:grid-rows-2 border-t sm:border-t-0 sm:border-l border-line">
          <div className="p-4 min-w-0">
            <p className="text-xs text-fg-subtle">Entradas no mês</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-marca truncate">+{formatarCentavos(resumo.mes.entradas)}</p>
          </div>
          <div className="p-4 min-w-0 border-l sm:border-l-0 sm:border-t border-line">
            <p className="text-xs text-fg-subtle">Saídas no mês</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-fg truncate">−{formatarCentavos(resumo.mes.saidas)}</p>
          </div>
        </div>
      )}
    </div>
  );
}
