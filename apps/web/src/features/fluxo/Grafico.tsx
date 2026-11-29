import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Forecast } from '@/api/types';
import { formatarCentavos } from '@/domain/dinheiro';
import { dataCurta, mesCurtoDeData } from './formato';

export type Modo = 'saldo' | 'movimento';

interface Ponto {
  /** Primeiro dia do ponto (no modo movimento, o começo da semana) */
  data: string;
  ate: string;
  entra: number;
  sai: number;
  saldo: number;
  baixo: number;
  alto: number;
  previsto: boolean;
}

/** Saldo: os 30 dias reais e os previstos. Movimento: o que entra e sai, semana a semana (só o previsto). */
function montar(f: Forecast, modo: Modo): Ponto[] {
  if (modo === 'saldo') {
    return [
      ...f.history.map((h) => ({ data: h.date, ate: h.date, entra: 0, sai: 0, saldo: h.balance, baixo: h.balance, alto: h.balance, previsto: false })),
      ...f.days.map((d) => ({ data: d.date, ate: d.date, entra: d.income, sai: d.expenses, saldo: d.balance, baixo: d.low, alto: d.high, previsto: true })),
    ];
  }
  const semanas: Ponto[] = [];
  for (let i = 0; i < f.days.length; i += 7) {
    const bloco = f.days.slice(i, i + 7);
    const ultimo = bloco[bloco.length - 1];
    semanas.push({
      data: bloco[0].date, ate: ultimo.date,
      entra: bloco.reduce((s, d) => s + d.income, 0), sai: bloco.reduce((s, d) => s + d.expenses, 0),
      saldo: ultimo.balance, baixo: ultimo.low, alto: ultimo.high, previsto: true,
    });
  }
  return semanas;
}

const caminho = (xs: number[], ys: number[]) => xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x},${ys[i]}`).join(' ');

interface Props {
  f: Forecast;
  modo: Modo;
}

/**
 * Gráfico do fluxo (como o "Cash Management" do modelo). O cartão verde-claro mostra o dia escolhido;
 * ao abrir, é o dia do menor saldo, o que mais importa numa previsão.
 */
export default function Grafico({ f, modo }: Props) {
  const pontos = useMemo(() => montar(f, modo), [f, modo]);
  const inicioPrevisto = pontos.findIndex((p) => p.previsto);
  const indiceMenor = modo === 'saldo'
    ? pontos.findIndex((p) => p.previsto && p.data === f.lowest.date)
    : pontos.findIndex((p) => p.data <= f.lowest.date && p.ate >= f.lowest.date);
  const [escolhido, setEscolhido] = useState<number | null>(null);
  const ativo = Math.min(escolhido ?? (indiceMenor >= 0 ? indiceMenor : pontos.length - 1), pontos.length - 1);
  const areaRef = useRef<HTMLDivElement>(null);

  const valores = modo === 'saldo' ? pontos.flatMap((p) => [p.baixo, p.alto, p.saldo]) : pontos.flatMap((p) => [p.entra, p.sai]);
  const minimo = modo === 'saldo' ? Math.min(...valores) : 0;
  const maximo = Math.max(...valores, minimo + 1);
  const folga = (maximo - minimo) * 0.1;
  const piso = modo === 'saldo' ? minimo - folga : 0;
  const teto = maximo + folga;
  const x = (i: number) => (pontos.length === 1 ? 50 : (i / (pontos.length - 1)) * 100);
  const y = (v: number) => 100 - ((v - piso) / (teto - piso)) * 100;
  const xs = pontos.map((_, i) => x(i));

  const escolherPeloPonteiro = (e: PointerEvent<HTMLDivElement>) => {
    const caixa = areaRef.current?.getBoundingClientRect();
    if (!caixa) return;
    const i = Math.round(((e.clientX - caixa.left) / caixa.width) * (pontos.length - 1));
    const limitado = Math.max(modo === 'saldo' ? inicioPrevisto : 0, Math.min(pontos.length - 1, i));
    setEscolhido(limitado);
  };

  // Rótulos dos meses no eixo: o primeiro ponto de cada mês
  const meses = pontos
    .map((p, i) => ({ i, mes: p.data.slice(0, 7) }))
    .filter((p, k, lista) => k === 0 || p.mes !== lista[k - 1].mes);

  const p = pontos[ativo];
  const xp = x(ativo);
  const abreParaEsquerda = xp > 62;
  const negativo = modo === 'saldo' && minimo < 0;

  return (
    <div className="relative">
      <div
        ref={areaRef}
        role="img"
        aria-label={modo === 'saldo' ? `Saldo previsto até ${dataCurta(f.until)}: menor saldo de ${formatarCentavos(f.lowest.balance)} em ${dataCurta(f.lowest.date)}` : 'Entradas e saídas previstas por semana'}
        className="relative h-[260px] md:h-[300px] xl:h-[340px] touch-pan-y cursor-crosshair"
        onPointerMove={(e) => e.pointerType === 'mouse' && escolherPeloPonteiro(e)}
        onPointerDown={escolherPeloPonteiro}
      >
        {modo === 'saldo' && (
          <>
            {/* Faixa do "pode variar": listras finas, recortadas em % (não distorcem) */}
            <div
              aria-hidden="true"
              className="absolute inset-0 listrado-grafico"
              style={{
                clipPath: `polygon(${pontos.slice(inicioPrevisto).map((q, k) => `${x(inicioPrevisto + k)}% ${y(q.alto)}%`).join(', ')}, ${pontos
                  .slice(inicioPrevisto)
                  .map((q, k) => `${x(inicioPrevisto + k)}% ${y(q.baixo)}%`)
                  .reverse()
                  .join(', ')})`,
              }}
            />
            {/* Hoje: o que está à esquerda já aconteceu */}
            <div aria-hidden="true" className="absolute top-0 bottom-0 border-l border-dashed border-fg/20" style={{ left: `${x(inicioPrevisto - 1)}%` }}>
              <span className="absolute -top-0.5 left-1.5 text-[10px] text-fg-subtle">hoje</span>
            </div>
            {negativo && (
              <div aria-hidden="true" className="absolute left-0 right-0 border-t border-dashed border-red-500/50" style={{ top: `${y(0)}%` }}>
                <span className="absolute right-0 -top-4 text-[10px] text-red-400">R$ 0</span>
              </div>
            )}
          </>
        )}

        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
          <defs>
            <linearGradient id="fluxo-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8ccf1d" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#8ccf1d" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="fluxo-cinza" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.12" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          {modo === 'saldo' ? (
            <g className="text-fg">
              <path d={`${caminho(xs.slice(inicioPrevisto - 1), pontos.slice(inicioPrevisto - 1).map((q) => y(q.saldo)))} L100,100 L${x(inicioPrevisto - 1)},100 Z`} fill="url(#fluxo-cinza)" />
              <path d={caminho(xs.slice(0, inicioPrevisto), pontos.slice(0, inicioPrevisto).map((q) => y(q.saldo)))} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              <path d={caminho(xs.slice(inicioPrevisto - 1), pontos.slice(inicioPrevisto - 1).map((q) => y(q.saldo)))} fill="none" stroke="currentColor" strokeOpacity="0.75" strokeWidth="2" strokeDasharray="6 5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </g>
          ) : (
            <g className="text-fg">
              <path d={`${caminho(xs, pontos.map((q) => y(q.entra)))} L100,100 L0,100 Z`} fill="url(#fluxo-area)" />
              <path d={caminho(xs, pontos.map((q) => y(q.entra)))} fill="none" stroke="#8ccf1d" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              <path d={caminho(xs, pontos.map((q) => y(q.sai)))} fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </g>
          )}
        </svg>

        {/* Dia escolhido: linha, ponto e o cartão verde-claro */}
        <div aria-hidden="true" className="absolute top-0 bottom-0 border-l border-fg/25 pointer-events-none" style={{ left: `${xp}%` }} />
        <span
          aria-hidden="true"
          className={`absolute w-3 h-3 -ml-1.5 -mt-1.5 rounded-full ring-4 ring-card pointer-events-none ${modo === 'saldo' && p.saldo < 0 ? 'bg-red-500' : 'bg-[#8ccf1d] shadow-[0_0_12px_rgba(140,207,29,0.8)]'}`}
          style={{ left: `${xp}%`, top: `${y(modo === 'saldo' ? p.saldo : p.entra)}%` }}
        />
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={`${modo}-${ativo}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className={`absolute top-3 z-10 w-[188px] rounded-[18px] bg-[#dcf5b0] text-[#1c2a08] p-3.5 shadow-[0_16px_40px_-12px_rgba(140,207,29,0.45)] pointer-events-none`}
            style={abreParaEsquerda ? { right: `calc(${100 - xp}% + 14px)` } : { left: `calc(${xp}% + 14px)` }}
          >
            <p className="text-[11px] font-medium opacity-60">
              {p.data === p.ate ? dataCurta(p.data) : `${dataCurta(p.data)} a ${dataCurta(p.ate)}`}
              {!p.previsto && ' · real'}
            </p>
            {p.previsto && (
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <div className="rounded-xl bg-[#1c2a08] text-[#dcf5b0] px-2 py-1.5">
                  <p className="text-[9px] opacity-70">Entra</p>
                  <p className="text-[12px] font-semibold tabular-nums truncate">{formatarCentavos(p.entra).replace('R$', '').trim()}</p>
                </div>
                <div className="rounded-xl bg-[#1c2a08]/10 px-2 py-1.5">
                  <p className="text-[9px] opacity-70">Sai</p>
                  <p className="text-[12px] font-semibold tabular-nums truncate">{formatarCentavos(p.sai).replace('R$', '').trim()}</p>
                </div>
              </div>
            )}
            <p className="mt-2 text-[10px] opacity-60">{p.previsto ? 'Saldo previsto' : 'Saldo'}</p>
            <p className={`text-[22px] leading-none font-semibold tracking-tight tabular-nums ${p.saldo < 0 ? 'text-red-700' : ''}`}>{formatarCentavos(p.saldo)}</p>
            {p.previsto && p.alto !== p.baixo && (
              <p className="mt-1.5 text-[10px] opacity-60 tabular-nums">pode ficar entre {formatarCentavos(p.baixo)} e {formatarCentavos(p.alto)}</p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Eixo dos meses */}
      <div aria-hidden="true" className="relative mt-3 h-4 text-[11px] text-fg-subtle">
        {meses.map(({ i, mes }) => (
          <span key={mes} className="absolute -translate-x-1/2 first:translate-x-0 capitalize" style={{ left: `${x(i)}%` }}>
            {mesCurtoDeData(`${mes}-01`)}
          </span>
        ))}
      </div>
    </div>
  );
}
