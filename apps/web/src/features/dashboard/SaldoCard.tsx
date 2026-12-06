import { Link } from 'react-router-dom';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { formatarCentavos } from '@/domain/dinheiro';
import { ROUTES } from '@/constants/navigation';
import type { ResumoFinanceiro } from './useResumoFinanceiro';

interface SaldoCardProps {
  resumo: ResumoFinanceiro;
}

// Saldo em caixa + variação no mês.
export default function SaldoCard({ resumo }: SaldoCardProps) {
  const { saldo, variacaoMes, temLancamentos } = resumo;
  const subiu = variacaoMes >= 0;


  return (
    <div className="w-full rounded-2xl bg-card border border-line py-4 px-4 relative overflow-hidden backdrop-blur-xl shadow-2xl">
      <div className="absolute -top-10 -left-10 w-40 h-40 bg-[#8ccf1d]/20 rounded-full blur-3xl pointer-events-none" />
      <p className="text-fg-muted text-sm mb-1 relative z-10">Saldo atual</p>
      <h2 className={`text-4xl font-bold tracking-tighter relative z-10 truncate ${saldo < 0 ? 'text-red-400' : 'text-fg'}`}>
        {formatarCentavos(saldo)}
      </h2>

      {temLancamentos ? (
        <div className={`flex items-center gap-2 mt-2 text-sm font-medium relative z-10 ${subiu ? 'text-marca' : 'text-red-400'}`}>
          {subiu ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
          <span>{subiu ? '+' : '−'}{formatarCentavos(Math.abs(variacaoMes))} este mês</span>
        </div>
      ) : (
        <Link to={ROUTES.lancamento} className="inline-flex mt-2 text-sm font-medium text-marca relative z-10 hover:underline">
          Registre seu primeiro lançamento →
        </Link>
      )}

    </div>
  );
}
