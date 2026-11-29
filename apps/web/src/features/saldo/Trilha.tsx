import { Check } from 'lucide-react';
import type { Journey, MilestoneKind } from '@/api/types';
import { formatarCentavos } from '@/domain/dinheiro';
import { mesAno } from './formato';

const ROTULO: Record<MilestoneKind, string> = {
  start: 'Primeiro lançamento',
  'first-positive': 'Primeiro mês positivo',
  'reserve-1': 'Reserva de 1 mês',
  'reserve-3': 'Reserva de 3 meses',
  'reserve-6': 'Reserva de 6 meses',
};

/**
 * Trilha da jornada (como o "roadmap" do modelo): etapas ligadas por uma linha.
 * Cumpridas ganham o ponto verde; a próxima tem um anel; as de depois ficam tracejadas.
 */
export default function Trilha({ j }: { j: Journey }) {
  const proxima = j.milestones.findIndex((m) => m.reached === null);
  const atual = proxima === -1 ? null : j.milestones[proxima];

  const legenda = (i: number) => {
    const m = j.milestones[i];
    if (m.reached) return mesAno(m.reached);
    if (m.target === null) return m.kind === 'first-positive' ? 'ainda não' : 'sem saídas ainda';
    return i === proxima ? `faltam ${formatarCentavos(Math.max(m.target - j.balance, 0))}` : formatarCentavos(m.target);
  };

  return (
    <div aria-label="Etapas da sua jornada">
      <ol className="flex items-start">
        {j.milestones.map((m, i) => {
          const feito = m.reached !== null;
          const proximoFeito = j.milestones[i + 1]?.reached != null;
          const ultimo = i === j.milestones.length - 1;
          return (
            <li key={m.kind} className="relative flex-1 min-w-0 flex flex-col items-center text-center">
              {/* Linha até a próxima etapa: cheia entre etapas cumpridas, tracejada no que falta */}
              {!ultimo && (
                <span
                  aria-hidden="true"
                  className={`absolute top-[9px] left-1/2 w-full h-0 border-t-2 ${feito && proximoFeito ? 'border-[#8ccf1d]/55' : 'border-dashed border-fg/15'}`}
                />
              )}
              <span
                className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                  feito
                    ? 'bg-[#8ccf1d] text-[#06210a] shadow-[0_0_10px_rgba(140,207,29,0.45)]'
                    : i === proxima
                      ? 'bg-surface ring-2 ring-[#8ccf1d]/60'
                      : 'bg-surface border-2 border-fg/15'
                }`}
              >
                {feito ? <Check size={12} strokeWidth={3} /> : i === proxima && <span className="w-1.5 h-1.5 rounded-full bg-[#8ccf1d]" />}
              </span>
              <span className="sr-only">{feito ? 'Concluída: ' : i === proxima ? 'Próxima: ' : 'Depois: '}</span>
              <p className={`hidden sm:block mt-2 px-1 text-[11px] lg:text-xs leading-tight ${feito || i === proxima ? 'text-fg' : 'text-fg-subtle'}`}>{ROTULO[m.kind]}</p>
              <p className={`hidden sm:block mt-0.5 px-1 text-[10px] lg:text-[11px] leading-tight tabular-nums truncate max-w-full ${i === proxima ? 'text-marca' : 'text-fg-subtle'}`}>{legenda(i)}</p>
            </li>
          );
        })}
      </ol>
      {/* Celular: os nomes não cabem embaixo de cada ponto; mostra só a próxima etapa */}
      <p className="sm:hidden mt-2 text-xs text-fg-muted text-center">
        {atual ? <>Próxima etapa: <span className="text-fg">{ROTULO[atual.kind]}</span> · <span className="text-marca">{legenda(proxima)}</span></> : 'Todas as etapas cumpridas'}
      </p>
    </div>
  );
}
