import { formatarCentavos, reaisParaCentavos } from '@/domain/dinheiro';
import type { Lancamento } from '@/types/lancamento';
import type { ResumoFinanceiro } from './useResumoFinanceiro';

const soma = (itens: readonly Lancamento[], tipo: 'Entrada' | 'Saída') =>
  itens.filter((l) => l.tipo === tipo).reduce((t, l) => t + reaisParaCentavos(l.valor), 0);

/** O que entra e o que sai nos próximos 7 dias */
export function ProximosDias({ resumo }: { resumo: ResumoFinanceiro }) {
  const { vencemHoje, proximos7Dias } = resumo.pendencias;
  const proximos = [...vencemHoje.itens, ...proximos7Dias.itens];
  const entra = soma(proximos, 'Entrada');
  const sai = soma(proximos, 'Saída');
  if (!entra && !sai) return null;

  return (
    <section aria-label="Próximos 7 dias" className="rounded-[22px] border border-line bg-card">
      <p className="px-4 pt-3.5 text-[11px] text-fg-subtle">Próximos 7 dias</p>
      <div className="grid grid-cols-2 divide-x divide-line mt-2 border-t border-line">
        <div className="px-4 py-3 min-w-0">
          <p className="text-[11px] text-fg-subtle">Entra</p>
          <p className="mt-0.5 text-sm font-medium tabular-nums text-marca truncate">+{formatarCentavos(entra)}</p>
        </div>
        <div className="px-4 py-3 min-w-0">
          <p className="text-[11px] text-fg-subtle">Sai</p>
          <p className="mt-0.5 text-sm font-medium tabular-nums text-fg truncate">−{formatarCentavos(sai)}</p>
        </div>
      </div>
    </section>
  );
}
