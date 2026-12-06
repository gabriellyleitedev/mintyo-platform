import type { Ref } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, CalendarDays, Lightbulb, Receipt, Target, TrendingDown, TrendingUp, Zap } from 'lucide-react';
import type { MonthResult, ResultSection } from '@/api/types';
import { formatarCentavos } from '@/domain/dinheiro';
import { mesExtenso } from '@/features/saldo/formato';
import { revelarAoRolar } from '@/utils/animations';
import { useFolhaSobreposta } from './useFolhaSobreposta';

const porcentagem = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

const card = 'rounded-[22px] bg-card border border-line';

function Variacao({ valor, bomQuandoSobe, className = '' }: { valor: number | null; bomQuandoSobe: boolean; className?: string }) {
  if (valor === null) return <span className={`text-xs text-fg-subtle ${className}`}>sem mês anterior</span>;
  const r = Math.round(valor);
  const bom = r === 0 ? null : r > 0 === bomQuandoSobe;
  const cor = bom === null ? 'text-fg-subtle' : bom ? 'text-marca' : 'text-red-400';
  const Icone = r >= 0 ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${cor} ${className}`}>
      <Icone size={13} />
      {r > 0 ? '+' : r < 0 ? '−' : ''}{porcentagem.format(Math.abs(r))}% vs mês anterior
    </span>
  );
}

/** Botão ↗ dos cartões: leva até a parte da tela que explica o número */
function Seta({ alvo, rotulo, escuro = false }: { alvo: string; rotulo: string; escuro?: boolean }) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      onClick={() => document.getElementById(alvo)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
      className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-colors ${escuro ? 'bg-[color-mix(in_srgb,var(--inv-texto)_10%,transparent)] text-[var(--inv-texto)] hover:bg-[color-mix(in_srgb,var(--inv-texto)_18%,transparent)]' : 'bg-fg/[0.06] text-fg-muted hover:text-fg hover:bg-fg/[0.1]'}`}
    >
      <ArrowUpRight size={17} />
    </button>
  );
}

function Cartoes({ r }: { r: MonthResult }) {
  const lucro = r.result >= 0;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {/* Destaque: o lucro, no verde da marca */}
      <motion.section {...revelarAoRolar(0)} aria-label="Lucro do mês" className="relative overflow-hidden rounded-[22px] p-5 flex flex-col gap-3 sm:col-span-2 lg:col-span-1 cartao-invertido shadow-[0_16px_40px_-16px_var(--tema-sombra)]">
        <div className="relative flex items-start justify-between gap-3">
          <p className="text-sm font-medium opacity-60">{lucro ? 'Lucro do mês' : 'Prejuízo do mês'}</p>
          <Seta alvo="resultado-dre" rotulo="Ver o demonstrativo" escuro />
        </div>
        <p className={`relative text-[32px] xl:text-[38px] leading-none font-semibold tracking-tight tabular-nums truncate ${lucro ? '' : 'text-red-500'}`}>{formatarCentavos(r.result)}</p>
        <p className="relative text-xs font-medium opacity-60">
          {r.marginPercent === null ? 'Sem entradas neste mês' : `Margem de ${porcentagem.format(r.marginPercent)}% · de cada R$ 100, ${lucro ? `sobram R$ ${porcentagem.format(r.marginPercent)}` : 'nada sobra'}`}
        </p>
      </motion.section>

      <motion.section {...revelarAoRolar(1)} aria-label="Receitas do mês" className={`${card} p-5 flex flex-col gap-3`}>
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm text-fg-muted">Receitas</p>
          <Seta alvo="resultado-dre" rotulo="Ver as receitas por categoria" />
        </div>
        <p className="text-[28px] xl:text-[34px] leading-none font-semibold tracking-tight text-fg tabular-nums truncate">{formatarCentavos(r.income.total)}</p>
        <Variacao valor={r.change.income} bomQuandoSobe />
      </motion.section>

      <motion.section {...revelarAoRolar(2)} aria-label="Despesas do mês" className={`${card} p-5 flex flex-col gap-3`}>
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm text-fg-muted">Despesas</p>
          <Seta alvo="resultado-dre" rotulo="Ver as despesas por categoria" />
        </div>
        <p className="text-[28px] xl:text-[34px] leading-none font-semibold tracking-tight text-fg tabular-nums truncate">{formatarCentavos(r.expenses.total)}</p>
        <Variacao valor={r.change.expenses} bomQuandoSobe={false} />
      </motion.section>
    </div>
  );
}


function Secao({ titulo, secao, corBarra }: { titulo: string; secao: ResultSection; corBarra: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-medium text-fg">{titulo}</h3>
        <span className="text-sm md:text-base font-semibold text-fg tabular-nums">{formatarCentavos(secao.total)}</span>
      </div>
      {secao.byCategory.length === 0 ? (
        <p className="mt-2 text-xs text-fg-subtle">Nada neste mês.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2.5">
          {/* Como a lista de Lançamentos */}
          {secao.byCategory.map((linha, i) => {
            const fatia = (linha.amount / secao.total) * 100;
            return (
              <motion.li
                key={linha.category}
                className="min-w-0"
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: false, amount: 0.8 }}
                transition={{ duration: 0.35, ease: 'easeOut', delay: Math.min(i, 8) * 0.05 }}
              >
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="truncate text-fg-muted">{linha.category}</span>
                  <span className="shrink-0 text-fg tabular-nums">
                    <span className="text-fg-subtle mr-2">{porcentagem.format(fatia)}%</span>
                    {formatarCentavos(linha.amount)}
                  </span>
                </div>
                <div className="mt-1 h-1 rounded-full bg-fg/[0.06] overflow-hidden" aria-hidden="true">
                  <motion.div
                    className={`h-full rounded-full ${corBarra}`}
                    initial={{ width: '0%' }}
                    whileInView={{ width: `${fatia}%` }}
                    viewport={{ once: false, amount: 0.8 }}
                    transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.1 + Math.min(i, 8) * 0.05 }}
                  />
                </div>
              </motion.li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Demonstrativo({ r, folhaRef, alturaMinima }: { r: MonthResult; folhaRef: Ref<HTMLElement>; alturaMinima: number }) {
  const lucro = r.result >= 0;
  return (
    // Folha que sobe por cima do resto, como a lista da tela de Lançamentos (useFolhaSobreposta)
    <section
      ref={folhaRef}
      id="resultado-dre"
      aria-label="Demonstrativo do resultado"
      style={{ minHeight: alturaMinima || undefined }}
      className="relative z-20 rounded-[28px] bg-card border border-line shadow-[0_-24px_48px_-12px_rgba(0,0,0,0.55)] scroll-mt-36 px-5 pb-5 pt-3 md:px-6 md:pb-6 flex flex-col gap-6 min-w-0"
    >
      {/* Alça, como num bottom sheet */}
      <div aria-hidden="true" className="self-center w-10 h-1 rounded-full bg-fg/15 -mb-2" />
      <div>
        <h2 className="text-[15px] font-medium text-fg">Demonstrativo do mês</h2>
        <p className="text-xs text-fg-subtle mt-0.5">Só o que já foi pago ou recebido.</p>
      </div>
      {/* Receitas e despesas lado a lado no computador, uma embaixo da outra no celular */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10">
        <Secao titulo="Receitas" secao={r.income} corBarra="bg-[#8ccf1d]" />
        <Secao titulo="(−) Despesas" secao={r.expenses} corBarra="bg-fg/35" />
      </div>
      <div className="border-t border-line pt-4 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
        <p className="text-xs text-fg-subtle">
          {r.investments > 0
            ? `Você também investiu ${formatarCentavos(r.investments)}. Investimento não é despesa, por isso fica fora do lucro.`
            : 'Receitas menos despesas.'}
        </p>
        <p className="flex items-baseline gap-3 shrink-0">
          <span className="text-sm font-semibold text-fg">= {lucro ? 'Lucro' : 'Prejuízo'}</span>
          <span className={`text-lg font-semibold tabular-nums ${lucro ? 'text-marca' : 'text-red-400'}`}>{formatarCentavos(r.result)}</span>
        </p>
      </div>
    </section>
  );
}

type Insight = MonthResult['insights'][number];

const TOM: Record<Insight['tone'], string> = {
  good: 'text-marca bg-[#8ccf1d]/12',
  bad: 'text-red-400 bg-red-500/12',
  neutral: 'text-fg-muted bg-fg/[0.06]',
};

const TIPO: Record<Insight['kind'], { rotulo: string; Icone: typeof Lightbulb }> = {
  change: { rotulo: 'Lucro', Icone: TrendingUp },
  'biggest-expense': { rotulo: 'Maior despesa', Icone: Receipt },
  'best-day': { rotulo: 'Melhor dia', Icone: CalendarDays },
  'break-even': { rotulo: 'Para empatar', Icone: Target },
};

/** Colunas no computador: uma por frase, até 4 (classes fixas para o Tailwind achar) */
const COLUNAS = ['', 'xl:grid-cols-1', 'xl:grid-cols-2', 'xl:grid-cols-3', 'xl:grid-cols-4'];

// O que mudou: uma faixa de cartõezinhos, um por coisa que a Mintyo percebeu no mês.
function RaioX({ r }: { r: MonthResult }) {
  if (r.insights.length === 0) return null;
  return (
    <section aria-label="O que mudou no mês" className="flex flex-col gap-3">
      <div className="flex items-baseline gap-2 px-1">
        <Zap size={14} className="text-marca self-center fill-current" />
        <h2 className="text-[15px] font-medium text-fg first-letter:uppercase">O que mudou em {mesExtenso(r.month).split(' ')[0]}</h2>
        <p className="text-xs text-fg-subtle truncate">· o que a Mintyo percebeu nos seus números</p>
      </div>
      <ul className={`grid grid-cols-1 sm:grid-cols-2 sm:[&>li:last-child:nth-child(odd)]:col-span-2 xl:[&>li:last-child:nth-child(odd)]:col-span-1 ${COLUNAS[Math.min(r.insights.length, 4)]} gap-4`}>
        {r.insights.map((i, n) => {
          const { rotulo, Icone } = TIPO[i.kind];
          const IconeFinal = i.kind === 'change' && i.tone === 'bad' ? TrendingDown : Icone;
          return (
            <motion.li key={i.kind} {...revelarAoRolar(n)} className={`${card} p-4 flex gap-3 items-start min-w-0`}>
              <span className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${TOM[i.tone]}`}>
                <IconeFinal size={16} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] text-fg-subtle">{rotulo}</p>
                <p className="text-[15px] font-semibold text-fg leading-snug">{i.title}</p>
                <p className="mt-0.5 text-xs text-fg-muted leading-snug">{i.detail}</p>
              </div>
            </motion.li>
          );
        })}
      </ul>
    </section>
  );
}

// Aba Análise: cartões no topo, o raio-x logo abaixo
export default function Analise({ r }: { r: MonthResult }) {
  const { topoRef, folhaRef, estiloTopo, veu, desfocado, alturaFolha } = useFolhaSobreposta();
  return (
    <div className="flex flex-col gap-6">
      {/* Tudo de cima trava no lugar e fica para trás, desfocado, quando o Demonstrativo sobe */}
      <div ref={topoRef} style={estiloTopo} className="z-0">
        {/* Véu que esconde o de trás conforme a folha sobe; o desfoque liga uma vez só */}
        <motion.div aria-hidden="true" style={{ opacity: veu }} className="pointer-events-none absolute inset-0 z-10 bg-surface rounded-[22px]" />
        <div className={`flex flex-col gap-6 transition-[filter] duration-500 ${desfocado ? 'blur-[4px]' : ''}`}>
          <Cartoes r={r} />
          <RaioX r={r} />
        </div>
      </div>
      <Demonstrativo r={r} folhaRef={folhaRef} alturaMinima={alturaFolha} />
    </div>
  );
}
