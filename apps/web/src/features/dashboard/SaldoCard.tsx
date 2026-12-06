import { Link } from 'react-router-dom';
import { ArrowRight, TrendingDown, TrendingUp } from 'lucide-react';
import { formatarCentavos, reaisParaCentavos } from '@/domain/dinheiro';
import { ROUTES } from '@/constants/navigation';
import type { ResumoFinanceiro } from './useResumoFinanceiro';

interface SaldoCardProps {
  resumo: ResumoFinanceiro;
}

// Saldo em caixa + variação no mês; ao lado, o dinheiro de clientes que já venceu (o que dá para recuperar).
export default function SaldoCard({ resumo }: SaldoCardProps) {
  const { saldo, variacaoMes, temLancamentos } = resumo;
  const subiu = variacaoMes >= 0;

  const atrasados = resumo.pendencias.atrasadas.itens.filter((l) => l.tipo === 'Entrada');
  const atrasado = atrasados.reduce((total, l) => total + reaisParaCentavos(l.valor), 0);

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

      {atrasado > 0 && (
        <Link
          to={`${ROUTES.contas}?aba=receber`}
          className="relative z-10 flex flex-col justify-center gap-1 p-4 min-w-0 border-t sm:border-t-0 sm:border-l border-line hover:bg-fg/[0.03] transition-colors"
        >
          <span className="text-sm text-fg-muted">A receber, já vencido</span>
          <span className="text-2xl font-semibold tracking-tight tabular-nums text-amber-400 truncate">{formatarCentavos(atrasado)}</span>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-marca">
            {atrasados.length} {atrasados.length === 1 ? 'cliente' : 'clientes'} · Cobrar <ArrowRight size={13} />
          </span>
        </Link>
      )}
    </div>
  );
}
