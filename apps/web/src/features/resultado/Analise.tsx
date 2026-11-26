import { useState, type Ref } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, CalendarDays, Lightbulb, Receipt, Target, TrendingDown, TrendingUp, Zap } from 'lucide-react';
import type { MonthResult, PaymentMethod, ResultSection } from '@/api/types';
import { formatarCentavos } from '@/domain/dinheiro';
import { mesExtenso } from '@/features/saldo/formato';
import { revelarAoRolar } from '@/utils/animations';
import { useFolhaSobreposta } from './useFolhaSobreposta';

const porcentagem = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const DIAS_EXTENSO = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
/** Segunda primeiro, como a semana de trabalho */
const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0];
const METODOS: Record<PaymentMethod, string> = { PIX: 'Pix', DEBIT: 'Débito', CREDIT: 'Crédito', CASH: 'Dinheiro' };
const SEMANAS = ['1–7', '8–14', '15–21', '22–28', '29+'];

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
          <Seta alvo="resultado-dias" rotulo="Ver em que dias você vende mais" />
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

/** "R$ 10.584,00" -> ["R$ 10.584", ",00"]: a parte inteira forte e os centavos apagados */
function partesDoValor(centavos: number): [string, string] {
  const texto = formatarCentavos(centavos);
  const virgula = texto.lastIndexOf(',');
  return virgula < 0 ? [texto, ''] : [texto.slice(0, virgula), texto.slice(virgula)];
}

/** Listras largas da barra escolhida (como no modelo) */
const LISTRAS_FORTES = {
  backgroundColor: 'color-mix(in srgb, var(--tema-fg) 5%, transparent)',
  backgroundImage: 'repeating-linear-gradient(135deg, color-mix(in srgb, var(--tema-fg) 20%, transparent) 0 6px, transparent 6px 13px)',
};

/**
 * Seus dias de venda: barras cinza com um ponto branco no topo; a escolhida (o melhor dia,
 * ou a que a pessoa tocar) enche de listras de baixo para cima e ganha o valor numa pílula verde.
 */
function DiasDaSemana({ r }: { r: MonthResult }) {
  const dias = ORDEM_DIAS.map((w) => r.byWeekday.find((d) => d.weekday === w) ?? { weekday: w, income: 0, count: 0 });
  const maximo = Math.max(...dias.map((d) => d.income));
  const melhor = maximo > 0 ? dias.find((d) => d.income === maximo)!.weekday : null;
  const [escolhido, setEscolhido] = useState<number | null>(null);
  const ativo = escolhido ?? melhor;
  const diaAtivo = dias.find((d) => d.weekday === ativo);

  return (
    <motion.section id="resultado-dias" {...revelarAoRolar(0)} aria-label="Entradas por dia da semana" className={`${card} scroll-mt-36 p-5 flex flex-col min-w-0 lg:col-span-5`}>
      <div>
        <h2 className="text-[15px] font-medium text-fg">Seus dias de venda</h2>
        <p className="text-xs text-fg-subtle mt-0.5">
          {diaAtivo && diaAtivo.income > 0
            ? `${DIAS_EXTENSO[diaAtivo.weekday].charAt(0).toUpperCase()}${DIAS_EXTENSO[diaAtivo.weekday].slice(1)}: ${diaAtivo.count} ${diaAtivo.count === 1 ? 'entrada' : 'entradas'} no mês`
            : 'Entradas pagas por dia da semana'}
        </p>
      </div>

      <div className="mt-12 flex-1 min-h-[190px] grid grid-cols-7 gap-1.5 md:gap-2 items-end">
        {dias.map((d) => {
          const altura = maximo > 0 ? Math.max((d.income / maximo) * 78, 14) : 14;
          const destaque = d.weekday === ativo && d.income > 0;
          const [valorInteiro, valorCentavos] = partesDoValor(d.income);
          return (
            <button
              key={d.weekday}
              type="button"
              onClick={() => setEscolhido(d.weekday)}
              aria-label={`${DIAS_EXTENSO[d.weekday]}: ${formatarCentavos(d.income)}`}
              aria-pressed={destaque}
              className="h-full flex flex-col items-center justify-end gap-3 group"
            >
              <div className="relative w-full flex-1 flex items-end">
                <div
                  className={`relative w-full transition-[border-radius,background-color] duration-500 ${
                    destaque
                      ? 'rounded-t-md rounded-b-[10px]'
                      : 'rounded-t-[18px] rounded-b-[10px] bg-fg/[0.11] group-hover:bg-fg/[0.16] shadow-[inset_0_1px_0_color-mix(in_srgb,var(--tema-fg)_10%,transparent)]'
                  }`}
                  style={{ height: `${altura}%` }}
                >
                  {/* Listras subindo como água enchendo o copo */}
                  <div className="absolute inset-0 rounded-[inherit] overflow-hidden">
                    <motion.div
                      initial={false}
                      animate={{ height: destaque ? '100%' : '0%' }}
                      transition={destaque ? { duration: 0.9, ease: [0.22, 1, 0.36, 1] } : { duration: 0.3, ease: 'easeIn' }}
                      className="absolute inset-x-0 bottom-0"
                      style={LISTRAS_FORTES}
                    />
                  </div>

                  {/* Ponto no topo da barra (o da escolhida brilha) */}
                  <span
                    aria-hidden="true"
                    className={`absolute left-1/2 -translate-x-1/2 rounded-full bg-fg transition-all duration-500 ${
                      destaque ? '-top-1 w-2.5 h-2.5 shadow-[0_0_12px_rgba(31,186,17,0.9)] ring-2 ring-[#1fba11]/60' : 'top-2 w-2 h-2'
                    }`}
                  />

                  {/* Pílula com o valor, em verde Treeyo claro */}
                  <AnimatePresence>
                    {destaque && (
                      <motion.span
                        key="valor"
                        initial={{ opacity: 0, y: 8, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.9 }}
                        transition={{ delay: 0.45, duration: 0.25 }}
                        className="absolute z-10 left-1/2 -translate-x-1/2 -top-4 -translate-y-full whitespace-nowrap rounded-2xl bg-[#c9f7bd] px-3 py-2 text-[13px] md:text-[15px] tabular-nums text-[#0b2a07] shadow-[0_8px_24px_rgba(31,186,17,0.25)]"
                      >
                        <span className="font-semibold">{valorInteiro.replace('R$', '').trim()}</span>
                        <span className="opacity-60">{valorCentavos}</span>
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
              </div>
              <span className={`text-[12px] md:text-[13px] transition-colors ${destaque ? 'text-fg' : 'text-fg-subtle'}`}>{DIAS[d.weekday]}</span>
            </button>
          );
        })}
      </div>
    </motion.section>
  );
}

/** Formas de pagamento × semanas do mês: quanto mais verde, mais entrou */
function MapaDeCalor({ r }: { r: MonthResult }) {
  const maximo = Math.max(0, ...r.paymentHeatmap.flatMap((h) => h.weeks));
  const total = r.paymentHeatmap.reduce((s, h) => s + h.total, 0);
  const lider = [...r.paymentHeatmap].sort((a, b) => b.total - a.total)[0];

  return (
    <motion.section {...revelarAoRolar(1)} aria-label="Entradas por forma de pagamento" className={`${card} p-5 flex flex-col min-w-0 lg:col-span-7`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-medium text-fg">Como você recebe</h2>
          <p className="text-xs text-fg-subtle mt-0.5">
            {total > 0 && lider ? `${METODOS[lider.method]} trouxe ${porcentagem.format((lider.total / total) * 100)}% das entradas` : 'Entradas por forma de pagamento e semana'}
          </p>
        </div>
        <div className="shrink-0 hidden sm:flex items-center gap-1 text-[10px] text-fg-subtle pt-1">
          menos
          {[0.08, 0.3, 0.55, 0.8, 1].map((o) => <span key={o} className="w-3 h-3 rounded-[4px]" style={{ background: `rgba(31,186,17,${o})` }} />)}
          mais
        </div>
      </div>

      <div className="mt-4 grid grid-cols-[64px_repeat(5,minmax(0,1fr))] gap-1.5 items-center">
        <span />
        {SEMANAS.map((s) => <span key={s} className="text-center text-[10px] text-fg-subtle">dias {s}</span>)}
        {r.paymentHeatmap.map((linha) => (
          <div key={linha.method} className="contents">
            <span className="text-xs text-fg-muted truncate">{METODOS[linha.method]}</span>
            {linha.weeks.map((valor, i) => {
              const forca = maximo > 0 ? valor / maximo : 0;
              return (
                <div
                  key={i}
                  title={`${METODOS[linha.method]}, dias ${SEMANAS[i]}: ${formatarCentavos(valor)}`}
                  className={`h-9 md:h-10 rounded-xl ${valor === 0 ? 'listrado-grafico' : ''}`}
                  style={valor > 0 ? { background: `rgba(31,186,17,${0.15 + forca * 0.85})` } : undefined}
                />
              );
            })}
          </div>
        ))}
      </div>
    </motion.section>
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
          {/* Como a lista de Lançamentos: cada linha entra deslizando, uma depois da outra,
              e a barrinha enche da esquerda para a direita */}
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
        <Secao titulo="Receitas" secao={r.income} corBarra="bg-[#1fba11]" />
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
  good: 'text-marca bg-[#1fba11]/12',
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

// Raio-X: uma faixa de cartõezinhos, um por coisa que a Treeyo percebeu no mês.
function RaioX({ r }: { r: MonthResult }) {
  if (r.insights.length === 0) return null;
  return (
    <section aria-label="Raio-X do mês" className="flex flex-col gap-3">
      <div className="flex items-baseline gap-2 px-1">
        <Zap size={14} className="text-marca self-center fill-current" />
        <h2 className="text-[15px] font-medium text-fg first-letter:uppercase">Raio-X de {mesExtenso(r.month).split(' ')[0]}</h2>
        <p className="text-xs text-fg-subtle truncate">· o que a Treeyo percebeu nos seus números</p>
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

// Aba Análise: cartões no topo, o raio-x logo abaixo, dias de venda e mapa de calor lado a lado
// e o demonstrativo inteiro no fim.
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
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <DiasDaSemana r={r} />
            <MapaDeCalor r={r} />
          </div>
        </div>
      </div>
      <Demonstrativo r={r} folhaRef={folhaRef} alturaMinima={alturaFolha} />
    </div>
  );
}
