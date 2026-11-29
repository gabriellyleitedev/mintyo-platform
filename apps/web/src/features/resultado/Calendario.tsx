import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDownLeft, ArrowUpRight, Check, PiggyBank, RotateCcw, Sparkles, X } from 'lucide-react';
import { useLancamentos } from '@/context/LancamentosContext';
import { ROUTES } from '@/constants/navigation';
import { contasEsquecidas, gradeDoMes, resumoDoPeriodo, semanaDe, type Dia } from '@/domain/calendario';
import { formatarCentavos, reaisParaCentavos } from '@/domain/dinheiro';
import { isRealizado } from '@/domain/resumo';
import type { DataISO } from '@/domain/datas';
import { mesExtenso, moedaCompacta } from '@/features/saldo/formato';
import { statusDoTipo, type Lancamento, type TipoLancamento } from '@/types/lancamento';
import { revelarAoRolar } from '@/utils/animations';

const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const card = 'rounded-[22px] vidro-escuro';
const dataCurta = (d: DataISO) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
/** "R$ 1,1 mil" -> "1,1 mil": dentro dos dias não cabe o R$ (a cor e o +/− já dizem que é dinheiro) */
const valorCurto = (centavos: number) => moedaCompacta(centavos).replace(/R\$\s?/, '');
const porExtenso = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
/** "2026-11-17" -> "terça-feira, 17 de novembro" */
const diaPorExtenso = (d: DataISO) => porExtenso.format(new Date(`${d}T00:00:00Z`));

const CRIAR: { tipo: TipoLancamento; rotulo: string; Icone: typeof ArrowUpRight; cor: string }[] = [
  { tipo: 'Entrada', rotulo: 'Entrada', Icone: ArrowDownLeft, cor: 'text-marca' },
  { tipo: 'Saída', rotulo: 'Saída', Icone: ArrowUpRight, cor: 'text-red-400' },
  { tipo: 'Investimento', rotulo: 'Investimento', Icone: PiggyBank, cor: 'text-sky-400' },
];

function Celula({ dia, hoje, selecionado, noPeriodo, aoEscolher }: { dia: Dia; hoje: DataISO; selecionado: boolean; noPeriodo: boolean; aoEscolher: () => void }) {
  const ehHoje = dia.data === hoje;
  const numero = Number(dia.data.slice(8, 10));
  return (
    <button
      type="button"
      onClick={aoEscolher}
      aria-label={`Dia ${numero}`}
      aria-pressed={selecionado}
      className={`relative min-h-[58px] md:min-h-[96px] rounded-xl md:rounded-2xl p-1.5 md:p-2 text-left flex flex-col gap-1 border transition-all duration-300 ${
        selecionado
          ? 'border-[#8ccf1d]/60 bg-[radial-gradient(120%_100%_at_100%_100%,rgba(140,207,29,0.28),transparent_70%)] shadow-[0_0_24px_rgba(140,207,29,0.25),inset_0_1px_0_var(--vidro-brilho)]'
          : dia.foraDoMes
            ? 'border-transparent listrado'
            : noPeriodo
              ? 'border-[#8ccf1d]/25 bg-[#8ccf1d]/[0.07] hover:bg-[#8ccf1d]/[0.12] hover:-translate-y-0.5'
              : 'border-[var(--vidro-borda)] bg-[var(--vidro-camada)] hover:bg-fg/[0.06] hover:-translate-y-0.5'
      } ${dia.foraDoMes ? 'opacity-50' : ''}`}
    >
      <span className={`text-xs md:text-[13px] w-6 h-6 rounded-full flex items-center justify-center ${ehHoje ? 'bg-brand text-brand-ink font-semibold shadow-[0_0_14px_rgba(140,207,29,0.7)]' : 'text-fg-muted'}`}>
        {numero}
      </span>

      {/* Celular: só bolinhas; do md em diante, os valores */}
      <div className="flex md:hidden gap-1 flex-wrap px-0.5">
        {dia.entrou > 0 && <span className="w-1.5 h-1.5 rounded-full bg-[#8ccf1d]" />}
        {dia.saiu > 0 && <span className="w-1.5 h-1.5 rounded-full bg-fg/50" />}
        {dia.aVencer > 0 && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
        {dia.atrasadas > 0 && <span className="w-1.5 h-1.5 rounded-full bg-red-500" />}
      </div>
      <div className="hidden md:flex flex-col items-start gap-1 text-[11px] leading-tight tabular-nums">
        {dia.entrou > 0 && <span className="vidro-pilula rounded-full px-1.5 py-px text-marca truncate max-w-full" title={moedaCompacta(dia.entrou)}>+{valorCurto(dia.entrou)}</span>}
        {dia.saiu > 0 && <span className="vidro-pilula rounded-full px-1.5 py-px text-fg-muted truncate max-w-full" title={moedaCompacta(dia.saiu)}>−{valorCurto(dia.saiu)}</span>}
        {dia.atrasadas > 0 && <span className="mt-0.5 self-start max-w-full truncate whitespace-nowrap rounded-full bg-red-500/15 text-red-400 px-1.5 py-px"><span className="hidden xl:inline">{dia.atrasadas} atrasada{dia.atrasadas > 1 && 's'}</span><span className="xl:hidden">{dia.atrasadas} atraso{dia.atrasadas > 1 && 's'}</span></span>}
        {dia.aVencer > 0 && <span className="mt-0.5 self-start max-w-full truncate whitespace-nowrap rounded-full bg-amber-400/15 text-amber-400 px-1.5 py-px"><span className="hidden xl:inline">{dia.aVencer} a vencer</span><span className="xl:hidden">{dia.aVencer} vence{dia.aVencer > 1 && 'm'}</span></span>}
      </div>
    </button>
  );
}

function ItemDoDia({ l, hoje, aoPagar }: { l: Lancamento; hoje: DataISO; aoPagar: () => void }) {
  const pago = isRealizado(l);
  const atrasado = !pago && l.data < hoje;
  const sinal = l.tipo === 'Entrada' ? '+' : '−';
  return (
    <li className="flex items-center gap-3 rounded-2xl vidro-pilula px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-sm text-fg truncate">{l.categoria}</p>
        <p className={`text-[11px] ${atrasado ? 'text-red-400' : pago ? 'text-fg-subtle' : 'text-amber-400'}`}>
          {l.status}{atrasado && ' · atrasado'} · {l.metodo}
        </p>
      </div>
      <span className={`text-sm font-semibold tabular-nums ${l.tipo === 'Entrada' ? 'text-marca' : 'text-fg'}`}>
        {sinal}{formatarCentavos(reaisParaCentavos(l.valor))}
      </span>
      {!pago && (
        <button
          type="button"
          onClick={aoPagar}
          title={l.tipo === 'Investimento' ? 'Marcar como executado' : l.tipo === 'Entrada' ? 'Marcar como recebido' : 'Marcar como pago'}
          className="shrink-0 w-8 h-8 rounded-full bg-[#8ccf1d]/15 text-marca flex items-center justify-center hover:bg-[#8ccf1d]/25 transition-colors"
        >
          <Check size={15} />
        </button>
      )}
    </li>
  );
}

interface Periodo {
  inicio: DataISO;
  /** null enquanto a pessoa ainda não tocou no dia final */
  fim: DataISO | null;
}

/** Mini calendário da coluna lateral: escolhe um período (toque no primeiro e no último dia). */
function MiniCalendario({ grade, hoje, mes, periodo, aoTocar }: {
  grade: Dia[];
  hoje: DataISO;
  mes: string;
  periodo: Periodo;
  aoTocar: (data: DataISO) => void;
}) {
  const fim = periodo.fim ?? periodo.inicio;
  const [a, b] = periodo.inicio <= fim ? [periodo.inicio, fim] : [fim, periodo.inicio];
  return (
    <div>
      <p className="text-sm font-medium text-fg first-letter:uppercase">{mesExtenso(mes)}</p>
      <div className="mt-3 grid grid-cols-7 gap-y-1 text-center">
        {SEMANA.map((d) => <span key={d} className="text-[10px] text-fg-subtle pb-1">{d.charAt(0)}</span>)}
        {grade.map((dia, i) => {
          const dentro = dia.data >= a && dia.data <= b;
          const ponta = dia.data === a || dia.data === b;
          // A faixa do período: arredonda só nas pontas e nas viradas de semana
          const comecoFaixa = dentro && (dia.data === a || i % 7 === 0);
          const fimFaixa = dentro && (dia.data === b || i % 7 === 6);
          const temMovimento = dia.entrou > 0 || dia.saiu > 0 || dia.aVencer > 0 || dia.atrasadas > 0;
          return (
            <button
              key={dia.data}
              type="button"
              onClick={() => aoTocar(dia.data)}
              aria-label={`Escolher dia ${Number(dia.data.slice(8, 10))}`}
              aria-pressed={dentro}
              className={`relative h-8 flex items-center justify-center ${dentro ? 'bg-[#8ccf1d]/15' : ''} ${comecoFaixa ? 'rounded-l-full' : ''} ${fimFaixa ? 'rounded-r-full' : ''} ${dia.foraDoMes ? 'opacity-35' : ''}`}
            >
              <span
                className={`relative w-7 h-7 rounded-full flex items-center justify-center text-[12px] tabular-nums transition-colors ${
                  ponta
                    ? 'bg-brand text-brand-ink font-semibold shadow-[0_0_12px_rgba(140,207,29,0.55)]'
                    : dia.data === hoje
                      ? 'ring-1 ring-[#8ccf1d]/70 text-fg'
                      : dentro ? 'text-fg' : 'text-fg-muted hover:bg-fg/[0.06]'
                }`}
              >
                {Number(dia.data.slice(8, 10))}
              </span>
              {temMovimento && !ponta && <span aria-hidden="true" className="absolute bottom-0.5 w-1 h-1 rounded-full bg-fg/40" />}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-fg-subtle">
        {periodo.fim === null ? 'Agora toque no último dia do período.' : 'Toque no primeiro e no último dia para escolher um período.'}
      </p>
    </div>
  );
}

// Aba Calendário (modo foco): à esquerda o mini calendário com o período, o resumo, os atalhos
// e as contas que faltam; à direita a grade do mês, com o dia aberto num cartão flutuante.
export default function Calendario({ mes, hoje }: { mes: string; hoje: DataISO }) {
  const { lancamentos, atualizarLancamento } = useLancamentos();
  const [diaAberto, setDiaAberto] = useState<DataISO | null>(null);
  const [periodoEscolhido, setPeriodoEscolhido] = useState<Periodo | null>(null);
  const [dispensadas, setDispensadas] = useState<string[]>([]);

  const grade = useMemo(() => gradeDoMes(lancamentos, mes, hoje), [lancamentos, mes, hoje]);
  // Sem escolha (ou escolha de outro mês): a semana de hoje, ou a primeira semana do mês
  const semanaPadrao = semanaDe(hoje.startsWith(mes) ? hoje : `${mes}-01`);
  const periodo: Periodo = periodoEscolhido && grade.some((d) => d.data === periodoEscolhido.inicio)
    ? periodoEscolhido
    : { inicio: semanaPadrao.inicio, fim: semanaPadrao.fim };
  const resumo = useMemo(
    () => resumoDoPeriodo(lancamentos, periodo.inicio, periodo.fim ?? periodo.inicio),
    [lancamentos, periodo.inicio, periodo.fim],
  );
  const esquecidas = useMemo(
    () => contasEsquecidas(lancamentos, mes, hoje).filter((c) => !dispensadas.includes(c.categoria)),
    [lancamentos, mes, hoje, dispensadas],
  );
  const diaDoCartao = diaAberto ? grade.find((d) => d.data === diaAberto) : undefined;
  const [pa, pb] = [resumo.inicio, resumo.fim];

  const tocarNoMini = (data: DataISO) =>
    setPeriodoEscolhido((p) => (!p || p.fim !== null ? { inicio: data, fim: null } : { inicio: p.inicio, fim: data }));
  const pagar = (l: Lancamento) => atualizarLancamento({ ...l, status: statusDoTipo(l.tipo, true) });
  const tituloPeriodo = pa === pb ? `Dia ${dataCurta(pa)}` : `De ${dataCurta(pa)} a ${dataCurta(pb)}`;

  return (
    <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Luzes verdes atrás dos cartões: é o que o vidro desfoca */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-0"
        style={{
          background:
            'radial-gradient(35% 40% at 45% 25%, rgba(140,207,29,0.13), transparent 70%), radial-gradient(30% 35% at 85% 85%, rgba(140,207,29,0.11), transparent 70%), radial-gradient(20% 25% at 58% 58%, rgba(140,207,29,0.06), transparent 70%)',
        }}
      />

      {/* Coluna lateral (no lugar da sidebar) */}
      {/* Tablet em pé: duas colunas (mini calendário | resumo e criar); computador: uma coluna lateral */}
      <div className="relative grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-4 content-start min-w-0 lg:col-span-4 xl:col-span-3">
        <motion.section {...revelarAoRolar(0)} aria-label="Escolher período" className={`${card} p-4 md:row-span-2 lg:row-span-1`}>
          <MiniCalendario grade={grade} hoje={hoje} mes={mes} periodo={periodo} aoTocar={tocarNoMini} />
        </motion.section>

        <motion.section {...revelarAoRolar(1)} aria-label="Resumo do período" className={`${card} p-4`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-medium text-fg">{tituloPeriodo}</h2>
            {periodoEscolhido && (
              <button
                type="button"
                onClick={() => setPeriodoEscolhido(null)}
                className="h-7 px-2.5 rounded-full text-[11px] text-fg-subtle hover:text-fg hover:bg-fg/[0.06] inline-flex items-center gap-1 transition-colors"
              >
                <RotateCcw size={12} /> Semana
              </button>
            )}
          </div>
          <dl className="mt-3 flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-xs text-fg-subtle">Entrou</dt>
              <dd className="text-sm font-semibold text-marca tabular-nums">{formatarCentavos(resumo.entrou)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-xs text-fg-subtle">Saiu</dt>
              <dd className="text-sm font-semibold text-fg tabular-nums">{formatarCentavos(resumo.saiu)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-xs text-fg-subtle">Pendente{resumo.pendentes !== 1 && 's'} ({resumo.pendentes})</dt>
              <dd className={`text-sm font-semibold tabular-nums ${resumo.aVencer < 0 ? 'text-amber-400' : 'text-fg'}`}>
                {resumo.aVencer < 0 ? '−' : resumo.aVencer > 0 ? '+' : ''}{formatarCentavos(Math.abs(resumo.aVencer))}
              </dd>
            </div>
          </dl>
          {/* Barrinha: quanto do que entrou o que saiu levou */}
          <div className="mt-3 h-1.5 rounded-full bg-fg/[0.06] overflow-hidden" aria-hidden="true">
            <div className="h-full rounded-full bg-[#8ccf1d]" style={{ width: `${resumo.entrou + resumo.saiu > 0 ? (resumo.entrou / (resumo.entrou + resumo.saiu)) * 100 : 0}%` }} />
          </div>
        </motion.section>

        <motion.section {...revelarAoRolar(2)} aria-label="Criar" className={`${card} p-4`}>
          <h2 className="text-[15px] font-medium text-fg">Criar</h2>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {CRIAR.map(({ tipo, rotulo, Icone, cor }) => (
              <Link
                key={tipo}
                to={`${ROUTES.lancamento}?tipo=${encodeURIComponent(tipo)}`}
                className="h-16 rounded-2xl vidro-pilula flex flex-col items-center justify-center gap-1 text-[11px] text-fg-muted hover:bg-fg/[0.08] hover:text-fg hover:-translate-y-0.5 transition-all"
              >
                <Icone size={16} className={cor} />
                {rotulo}
              </Link>
            ))}
          </div>
        </motion.section>

        {/* Faz por você: contas que todo mês aparecem e ainda não foram lançadas */}
        {esquecidas.length > 0 && (
          <motion.section {...revelarAoRolar(0)} aria-label="Contas que faltam lançar" className="rounded-[22px] vidro-escuro !border-[#8ccf1d]/30 p-4 md:col-span-2 lg:col-span-1">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-marca" />
              <h2 className="text-[15px] font-medium text-fg">Faltam lançar</h2>
            </div>
            <p className="text-xs text-fg-subtle mt-1">Saíram nos dois últimos meses e ainda não aparecem neste.</p>
            <ul className="mt-3 flex flex-col gap-2">
              {esquecidas.map((c) => (
                <li key={c.categoria} className="flex items-center gap-2 rounded-2xl vidro-pilula px-3 py-2">
                  <button type="button" onClick={() => setDiaAberto(c.data)} className="min-w-0 flex-1 text-left">
                    <p className="text-sm text-fg truncate">{c.categoria}</p>
                    <p className="text-[11px] text-fg-subtle">Dia {c.dia} · {formatarCentavos(c.valor)}</p>
                  </button>
                  <Link
                    to={`${ROUTES.lancamento}?tipo=${encodeURIComponent('Saída')}`}
                    className="shrink-0 h-8 px-3 rounded-full bg-brand text-brand-ink text-xs font-semibold inline-flex items-center hover:bg-brand-strong transition-colors"
                  >
                    Lançar
                  </Link>
                  <button
                    type="button"
                    aria-label={`Dispensar ${c.categoria}`}
                    onClick={() => setDispensadas((d) => [...d, c.categoria])}
                    className="shrink-0 w-8 h-8 rounded-full text-fg-subtle hover:text-fg hover:bg-fg/[0.06] flex items-center justify-center"
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          </motion.section>
        )}
      </div>

      {/* Grade do mês, com o dia aberto flutuando por cima */}
      <motion.section {...revelarAoRolar(1)} aria-label="Calendário do mês" className={`relative ${card} p-3 md:p-5 min-w-0 lg:col-span-8 xl:col-span-9`}>
        <div className="grid grid-cols-7 gap-1 md:gap-1.5">
          {SEMANA.map((d) => <span key={d} className="text-center text-[11px] text-fg-subtle pb-1">{d}</span>)}
          {grade.map((dia) => (
            <Celula
              key={dia.data}
              dia={dia}
              hoje={hoje}
              selecionado={dia.data === diaAberto}
              noPeriodo={dia.data >= pa && dia.data <= pb}
              aoEscolher={() => setDiaAberto((atual) => (atual === dia.data ? null : dia.data))}
            />
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-fg-subtle px-1">
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#8ccf1d]" />Entrou</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-fg/50" />Saiu</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-400" />A vencer</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-red-500" />Atrasado</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm bg-[#8ccf1d]/25" />Período escolhido</span>
        </div>

        {/* Cartão do dia: flutua sobre a grade no computador, fica embaixo dela no celular */}
        <AnimatePresence>
          {diaAberto && (
            <motion.div
              key={diaAberto}
              role="dialog"
              aria-label={`Lançamentos de ${diaPorExtenso(diaAberto)}`}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 300, damping: 28 }}
              className="mt-4 lg:mt-0 lg:absolute lg:right-6 lg:top-16 lg:w-[340px] z-20 rounded-[22px] vidro-luz p-5 flex flex-col gap-4 shadow-[0_30px_70px_-20px_rgba(0,0,0,0.6)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-[15px] font-medium text-fg first-letter:uppercase">{diaPorExtenso(diaAberto)}</h3>
                  <p className="text-xs text-fg-subtle mt-0.5">
                    {diaDoCartao && diaDoCartao.itens.length > 0
                      ? `${diaDoCartao.itens.length} lançamento${diaDoCartao.itens.length > 1 ? 's' : ''}`
                      : 'Nada lançado neste dia'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDiaAberto(null)}
                  aria-label="Fechar"
                  className="shrink-0 w-8 h-8 -mr-1 -mt-1 rounded-full text-fg-subtle hover:text-fg hover:bg-fg/[0.06] flex items-center justify-center"
                >
                  <X size={16} />
                </button>
              </div>
              {diaDoCartao && diaDoCartao.itens.length > 0 && (
                <ul className="flex flex-col gap-2 max-h-[240px] overflow-y-auto">
                  {diaDoCartao.itens.map((l) => <ItemDoDia key={l.id} l={l} hoje={hoje} aoPagar={() => pagar(l)} />)}
                </ul>
              )}
              <Link
                to={`${ROUTES.lancamento}?tipo=${encodeURIComponent('Entrada')}`}
                className="h-10 rounded-full bg-fg text-surface text-sm font-semibold inline-flex items-center justify-center hover:opacity-90 transition-opacity"
              >
                Novo lançamento
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>
    </div>
  );
}
