import { Link } from "react-router-dom";
import { ArrowDownLeft, ArrowUpRight, ChevronRight, TrendingUp, type LucideIcon } from "lucide-react";
import TituloSecao from "@/components/ui/TituloSecao";
import { ROUTES } from "@/constants/navigation";
import { formatarCentavos, reaisParaCentavos } from "@/domain/dinheiro";
import { formatarDataCurta } from "@/utils/formatters";
import type { Lancamento, TipoLancamento } from "@/types/lancamento";

const ICONE: Record<TipoLancamento, LucideIcon> = {
  Entrada: ArrowDownLeft,
  Saída: ArrowUpRight,
  Investimento: TrendingUp,
};

export function MovimentacoesRecentes({ itens }: { itens: readonly Lancamento[] }) {
  return (
    <section className="flex flex-col gap-3">
      <TituloSecao
        acao={
          <Link to={ROUTES.lancamento} className="flex items-center gap-0.5 text-xs text-fg-muted hover:text-fg transition-colors">
            Ver todas <ChevronRight size={14} />
          </Link>
        }
      >
        Movimentações
      </TituloSecao>

      {itens.length === 0 ? (
        <p className="rounded-[22px] border border-dashed border-line py-6 text-center text-sm text-fg-subtle">
          Nenhuma movimentação ainda
        </p>
      ) : (
        <ul className="rounded-[22px] border border-line bg-card divide-y divide-line overflow-hidden">
          {itens.map((l) => {
            const Icone = ICONE[l.tipo];
            const entrada = l.tipo === "Entrada";
            const pendente = l.status === "Pendente" || l.status === "Agendado";
            return (
              <li key={l.id} className="flex items-center gap-3 px-4 py-3">
                <span className="w-9 h-9 shrink-0 rounded-full bg-fg/[0.05] border border-line flex items-center justify-center text-fg-muted">
                  <Icone size={16} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-fg truncate">{l.categoria || l.tipo}</p>
                  <p className="text-[11px] text-fg-subtle truncate">
                    {formatarDataCurta(l.data)} · {l.metodo}{pendente ? ` · ${l.status}` : ""}
                  </p>
                </div>
                <p className={`text-sm font-medium tabular-nums ${entrada ? "text-marca" : "text-fg"}`}>
                  {entrada ? "+" : "−"}{formatarCentavos(reaisParaCentavos(l.valor))}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
