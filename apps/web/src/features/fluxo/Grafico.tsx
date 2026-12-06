import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Forecast } from '@/api/types';
import { formatarCentavos } from '@/domain/dinheiro';
import { dataCurta, mesCurtoDeData } from './formato';

interface Ponto {
  data: string;
  entra: number;
  sai: number;
  saldo: number;
  previsto: boolean;
}

/** Os 30 dias que já passaram e os previstos, numa linha só */
const montar = (f: Forecast): Ponto[] => [
  ...f.history.map((h) => ({ data: h.date, entra: 0, sai: 0, saldo: h.balance, previsto: false })),
  ...f.days.map((d) => ({ data: d.date, entra: d.income, sai: d.expenses, saldo: d.balance, previsto: true })),
];

const caminho = (xs: number[], ys: number[]) => xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x},${ys[i]}`).join(' ');

/** 1.234.567 centavos -> "R$ 12 mil" (o eixo precisa ser lido de relance) */
function curto(centavos: number) {
  const reais = Math.abs(centavos) / 100;
  const texto = reais >= 1_000_000 ? `${(reais / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : reais >= 1000 ? `${Math.round(reais / 1000)} mil` : String(Math.round(reais));
  return `${centavos < 0 ? '−' : ''}R$ ${texto}`;
}

/** Três marcas redondas no eixo (ex.: 100, 150, 200 mil) */
function marcas(piso: number, teto: number): number[] {
  const passoBruto = (teto - piso) / 3;
  const ordem = 10 ** Math.floor(Math.log10(Math.max(passoBruto, 1)));
  const passo = [1, 2, 5, 10].map((m) => m * ordem).find((p) => p >= passoBruto) ?? passoBruto;
  const lista: number[] = [];
  for (let v = Math.ceil(piso / passo) * passo; v <= teto; v += passo) lista.push(v);
  return lista;
}

// O saldo dia a dia: o que já passou em linha cheia, o que vem tracejado, o ponto mais baixo marcado
export default function Grafico({ f }: { f: Forecast }) {
  const pontos = useMemo(() => montar(f), [f]);
  const inicioPrevisto = Math.max(1, pontos.findIndex((p) => p.previsto));
  const indiceMenor = pontos.findIndex((p) => p.previsto && p.data === f.lowest.date);
  const [escolhido, setEscolhido] = useState<number | null>(null);
  const areaRef = useRef<HTMLDivElement>(null);

  const saldos = pontos.map((p) => p.saldo);
  const minimo = Math.min(...saldos);
  const maximo = Math.max(...saldos, minimo + 1);
  const folga = (maximo - minimo) * 0.15;
  const piso = minimo - folga;
  const teto = maximo + folga;
  const x = (i: number) => (pontos.length === 1 ? 50 : (i / (pontos.length - 1)) * 100);
  const y = (v: number) => 100 - ((v - piso) / (teto - piso)) * 100;
  const xs = pontos.map((_, i) => x(i));
  const futuro = pontos.slice(inicioPrevisto - 1);
  const xsFuturo = xs.slice(inicioPrevisto - 1);

  const escolherPeloPonteiro = (e: PointerEvent<HTMLDivElement>) => {
    const caixa = areaRef.current?.getBoundingClientRect();
    if (!caixa) return;
    const i = Math.round(((e.clientX - caixa.left) / caixa.width) * (pontos.length - 1));
    setEscolhido(Math.max(0, Math.min(pontos.length - 1, i)));
  };

  const meses = pontos
    .map((p, i) => ({ i, mes: p.data.slice(0, 7) }))
    .filter((p, k, lista) => k === 0 || p.mes !== lista[k - 1].mes);

  const menor = indiceMenor >= 0 ? pontos[indiceMenor] : null;
  const p = escolhido === null ? null : pontos[escolhido];
  const xp = escolhido === null ? 0 : x(escolhido);
  const vermelho = (v: number) => v < 0;

  return (
    <div className="relative">
      <div
        ref={areaRef}
        role="img"
        aria-label={`Saldo previsto até ${dataCurta(f.until)}: o ponto mais baixo é ${formatarCentavos(f.lowest.balance)} em ${dataCurta(f.lowest.date)}`}
        className="relative h-[240px] md:h-[300px] xl:h-[340px] 2xl:h-[380px] ml-14 touch-pan-y cursor-crosshair"
        onPointerMove={(e) => e.pointerType === 'mouse' && escolherPeloPonteiro(e)}
        onPointerDown={escolherPeloPonteiro}
        onPointerLeave={() => setEscolhido(null)}
      >
        {/* Escala: poucas linhas, valores redondos */}
        {marcas(piso, teto).map((v) => (
          <div key={v} aria-hidden="true" className={`absolute left-0 right-0 border-t ${v === 0 ? 'border-red-500/50 border-dashed' : 'border-fg/[0.06]'}`} style={{ top: `${y(v)}%` }}>
            <span className={`absolute -left-14 -translate-y-1/2 w-12 text-right text-[10px] tabular-nums ${v === 0 ? 'text-red-400' : 'text-fg-subtle'}`}>{curto(v)}</span>
          </div>
        ))}

        {/* Hoje: à esquerda já aconteceu, à direita é previsão */}
        <div aria-hidden="true" className="absolute top-0 bottom-0 border-l border-dashed border-fg/25" style={{ left: `${x(inicioPrevisto - 1)}%` }}>
          <span className="absolute -top-0.5 left-1.5 text-[10px] font-medium text-fg-muted">hoje</span>
        </div>

        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
          <defs>
            <linearGradient id="fluxo-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8ccf1d" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#8ccf1d" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${caminho(xsFuturo, futuro.map((q) => y(q.saldo)))} L100,100 L${x(inicioPrevisto - 1)},100 Z`} fill="url(#fluxo-area)" />
          <path className="text-fg" d={caminho(xs.slice(0, inicioPrevisto), pontos.slice(0, inicioPrevisto).map((q) => y(q.saldo)))} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          <path d={caminho(xsFuturo, futuro.map((q) => y(q.saldo)))} fill="none" stroke="#8ccf1d" strokeWidth="2.5" strokeDasharray="7 5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>

        {/* O ponto mais baixo fica sempre marcado: é o dia que pede atenção */}
        {menor && (
          <>
            <span
              aria-hidden="true"
              className={`absolute w-3 h-3 -ml-1.5 -mt-1.5 rounded-full ring-4 ring-card ${vermelho(menor.saldo) ? 'bg-red-500' : 'bg-amber-400'}`}
              style={{ left: `${x(indiceMenor)}%`, top: `${y(menor.saldo)}%` }}
            />
            <span
              aria-hidden="true"
              className={`absolute -translate-x-1/2 mt-3 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium ${vermelho(menor.saldo) ? 'bg-red-500/15 text-red-400' : 'bg-amber-500/15 text-amber-400'}`}
              style={{ left: `${Math.min(88, Math.max(12, x(indiceMenor)))}%`, top: `${y(menor.saldo)}%` }}
            >
              mais baixo: {curto(menor.saldo)} em {dataCurta(menor.data)}
            </span>
          </>
        )}

        {/* Dia sob o mouse ou o dedo */}
        {p && (
          <>
            <div aria-hidden="true" className="absolute top-0 bottom-0 border-l border-fg/25 pointer-events-none" style={{ left: `${xp}%` }} />
            <span
              aria-hidden="true"
              className={`absolute w-3 h-3 -ml-1.5 -mt-1.5 rounded-full ring-4 ring-card pointer-events-none ${vermelho(p.saldo) ? 'bg-red-500' : 'bg-[#8ccf1d]'}`}
              style={{ left: `${xp}%`, top: `${y(p.saldo)}%` }}
            />
          </>
        )}
        <AnimatePresence initial={false}>
          {p && (
            <motion.div
              key={escolhido}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className="absolute top-2 z-10 w-[176px] rounded-2xl bg-[#dcf5b0] text-[#1c2a08] px-3.5 py-3 shadow-[0_16px_40px_-12px_rgba(140,207,29,0.45)] pointer-events-none"
              style={xp > 60 ? { right: `calc(${100 - xp}% + 12px)` } : { left: `calc(${xp}% + 12px)` }}
            >
              <p className="text-[11px] font-medium opacity-60">{dataCurta(p.data)}{p.previsto ? ' · previsto' : ''}</p>
              <p className={`mt-0.5 text-xl leading-tight font-semibold tabular-nums ${vermelho(p.saldo) ? 'text-red-700' : ''}`}>{formatarCentavos(p.saldo)}</p>
              {p.previsto && (p.entra > 0 || p.sai > 0) && (
                <p className="mt-1 text-[11px] opacity-70 tabular-nums">
                  {p.entra > 0 && `+${curto(p.entra).replace('R$ ', '')}`}{p.entra > 0 && p.sai > 0 && ' · '}{p.sai > 0 && `−${curto(p.sai).replace('R$ ', '')}`} no dia
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div aria-hidden="true" className="relative mt-3 ml-14 h-4 text-[11px] text-fg-subtle">
        {meses.map(({ i, mes }) => (
          <span key={mes} className="absolute -translate-x-1/2 first:translate-x-0 capitalize" style={{ left: `${x(i)}%` }}>
            {mesCurtoDeData(`${mes}-01`)}
          </span>
        ))}
      </div>
    </div>
  );
}
