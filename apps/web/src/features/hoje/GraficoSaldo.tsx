import { useState, type PointerEvent } from 'react';
import { motion } from 'framer-motion';
import { dataISOParaBR } from '@/domain/datas';
import { formatarCentavos } from '@/domain/dinheiro';
import type { ResumoFinanceiro } from '@/features/dashboard/useResumoFinanceiro';
import { useFluxo } from '@/features/fluxo/useFluxo';
import { animacaoDeCartao } from '@/utils/animations';
import { CARTAO } from './Numeros';

const ALTURA = 100;
const dia = (iso: string) => dataISOParaBR(iso).slice(0, 5);

/** Curva suave que não passa do valor de nenhum dia */
const caminho = (pontos: [number, number][]) =>
  pontos.map(([x, y], i) => {
    if (!i) return `M${x} ${y}`;
    const [ax, ay] = pontos[i - 1];
    const meio = (ax + x) / 2;
    return `C${meio} ${ay} ${meio} ${y} ${x} ${y}`;
  }).join(' ');

export function GraficoSaldo({ resumo }: { resumo: ResumoFinanceiro }) {
  const previsao = useFluxo(30).data;
  const [foco, setFoco] = useState<number | null>(null);
  const { saldo, variacaoMes } = resumo;

  const passado = resumo.serie30.map((p) => ({ data: p.data, saldo: p.saldo }));
  const futuro = (previsao?.days ?? []).filter((d) => d.date > (passado.at(-1)?.data ?? '')).map((d) => ({ data: d.date, saldo: d.balance }));
  const serie = [...passado, ...futuro];
  const valores = serie.map((p) => p.saldo);
  const min = Math.min(...valores);
  const faixa = Math.max(...valores) - min || 1;
  const x = (i: number) => (i / Math.max(serie.length - 1, 1)) * 100;
  const y = (v: number) => ALTURA - 8 - ((v - min) / faixa) * (ALTURA - 16);
  const pontos = serie.map((p, i): [number, number] => [x(i), y(p.saldo)]);
  const hoje = passado.length - 1;
  const real = caminho(pontos.slice(0, hoje + 1));
  const atual = foco ?? hoje;
  const eixo = [1, 2 / 3, 1 / 3, 0].map((f) => min + faixa * f);
  const emMil = (v: number) => `${(v / 100_000).toLocaleString('pt-BR', { maximumFractionDigits: faixa < 1_000_000 ? 1 : 0 })} mil`;

  const [reais, centavos = '00'] = formatarCentavos(foco === null ? saldo : serie[atual].saldo).split(',');

  const seguir = (e: PointerEvent<HTMLDivElement>) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    setFoco(Math.round(Math.min(Math.max((e.clientX - left) / width, 0), 1) * (serie.length - 1)));
  };

  return (
    <motion.section {...animacaoDeCartao(0)} aria-label="Saldo: últimos 30 dias e previsão" data-assistente="overview.chart" className={`${CARTAO} relative h-full flex flex-col p-5 max-lg:gap-6 max-lg:rounded-none max-lg:!border-0 max-lg:!bg-transparent max-lg:!shadow-none max-lg:p-0`}>
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.1em] text-fg-muted">{foco === null ? 'Saldo atual' : `${atual > hoje ? 'Previsto para' : 'Saldo em'} ${dataISOParaBR(serie[atual].data)}`}</p>
          <p className="mt-2 text-[40px] md:text-5xl font-light tracking-tight tabular-nums text-fg">
            {reais}<span className="text-xl md:text-2xl text-fg-subtle">,{centavos}</span>
          </p>
          <p className="mt-2 text-xs text-fg-subtle">
            <span className={variacaoMes >= 0 ? 'text-marca' : 'text-red-400'}>{variacaoMes >= 0 ? '+' : '−'}{formatarCentavos(Math.abs(variacaoMes))}</span> este mês
          </p>
        </div>
        {futuro.length > 0 && (
          <div className="text-right max-lg:hidden">
            <p className="text-xs text-fg-subtle">Em 30 dias, pela previsão</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-fg-muted">{formatarCentavos(futuro[futuro.length - 1].saldo)}</p>
          </div>
        )}
      </div>

      {serie.length > 1 && (
        <div className="relative flex flex-1 flex-col max-lg:rounded-[22px] max-lg:border max-lg:border-fg/[0.14] max-lg:bg-fg/[0.06] max-lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] max-lg:p-4">
          <div className="mt-4 flex min-h-40 flex-1 gap-3 max-lg:mt-0">
            <div aria-hidden className="relative w-11 shrink-0 text-[11px] text-fg-subtle tabular-nums">
              {eixo.map((v) => <span key={v} className="absolute left-0 -translate-y-1/2 whitespace-nowrap" style={{ top: `${y(v)}%` }}>{emMil(v)}</span>)}
            </div>
            <div className="relative flex-1 touch-pan-y" onPointerMove={seguir} onPointerDown={seguir} onPointerLeave={() => setFoco(null)}>
              <svg viewBox={`0 0 100 ${ALTURA}`} preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full text-fg [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_94%,transparent)]">
                <defs>
                  <linearGradient id="area-saldo" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="currentColor" stopOpacity="0.22" />
                    <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={`${real} L${x(hoje)} ${ALTURA} L0 ${ALTURA} Z`} fill="url(#area-saldo)" />
                <path d={real} fill="none" stroke="currentColor" strokeOpacity="0.65" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                <path d={caminho(pontos.slice(hoje))} fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />
              </svg>
              <span className="absolute inset-y-0 w-px bg-fg/20" style={{ left: `${pontos[atual][0]}%` }} />
              <span className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#8ccf1d] bg-surface" style={{ left: `${pontos[atual][0]}%`, top: `${pontos[atual][1]}%` }} />
              {foco !== null && (
                <div
                  role="status"
                  className={`pointer-events-none absolute z-10 whitespace-nowrap rounded-xl border border-fg/10 bg-surface/50 px-3 py-2 shadow-xl backdrop-blur-xl ${pontos[atual][0] > 65 ? '-translate-x-[calc(100%+12px)]' : 'translate-x-3'}`}
                  style={{ left: `${pontos[atual][0]}%`, top: `clamp(0px, calc(${pontos[atual][1]}% - 64px), calc(100% - 60px))` }}
                >
                  <p className="text-[11px] text-fg-muted">{dataISOParaBR(serie[atual].data)}</p>
                  <p className="mt-1 flex items-center gap-2 text-xs text-fg">
                    <span className={`size-1.5 rounded-full ${atual > hoje ? 'bg-fg/40' : 'bg-[#8ccf1d]'}`} />
                    {atual > hoje ? 'Previsto' : 'Saldo'}
                    <span className="ml-3 font-medium tabular-nums">{formatarCentavos(serie[atual].saldo)}</span>
                  </p>
                </div>
              )}
            </div>
          </div>
          {futuro.length > 0 && (
            <p className="relative mt-3 flex justify-between text-xs text-fg-subtle lg:hidden">
              Em 30 dias, pela previsão <span className="font-medium tabular-nums text-fg-muted">{formatarCentavos(futuro[futuro.length - 1].saldo)}</span>
            </p>
          )}
          <div className="relative mt-2 ml-14 h-6 text-[11px] text-fg-subtle tabular-nums">
            <span className="absolute left-0 top-1">{dia(serie[0].data)}</span>
            <span className="absolute right-0 top-1">{dia(serie[serie.length - 1].data)}</span>
            <span
              className="absolute top-0 -translate-x-1/2 rounded-full border border-fg/10 bg-fg/90 px-2.5 py-1 font-medium text-surface"
              style={{ left: `clamp(24px, ${pontos[atual][0]}%, calc(100% - 24px))` }}
            >
              {atual === hoje ? 'hoje' : dia(serie[atual].data)}
            </span>
          </div>
        </div>
      )}
    </motion.section>
  );
}
