import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CalendarClock, Plus } from 'lucide-react';
import type { Forecast, Horizon } from '@/api/types';
import EsfumadoInferior from '@/components/ui/EsfumadoInferior';
import GlowTopo from '@/components/ui/GlowTopo';
import { Carregando, SemConexao } from '@/components/ui/EstadoPainel';
import { PageHeaderDesktop, PageHeaderMobile } from '@/components/layout/PageHeader';
import { useLayout } from '@/components/layout/contextoLayout';
import { ROUTES } from '@/constants/navigation';
import { formatarCentavos } from '@/domain/dinheiro';
import { Avisos, OQueVem } from '@/features/fluxo/Agenda';
import { dataComDia, dataCurta } from '@/features/fluxo/formato';
import Grafico, { type Modo } from '@/features/fluxo/Grafico';
import { CartoesLado, FaixaTopo } from '@/features/fluxo/Resumo';
import { useFluxo } from '@/features/fluxo/useFluxo';
import { BotaoTreeyo, PainelTreeyo, type Sugestao } from '@/features/treeyo/FaleComTreeyo';
import { containerVariants, itemVariants, revelarAoRolar } from '@/utils/animations';

const HORIZONTES: { id: Horizon; rotulo: string }[] = [
  { id: 30, rotulo: '30 dias' },
  { id: 60, rotulo: '60 dias' },
  { id: 90, rotulo: '90 dias' },
  { id: 180, rotulo: '6 meses' },
];
const MODOS: { id: Modo; rotulo: string }[] = [
  { id: 'saldo', rotulo: 'Saldo' },
  { id: 'movimento', rotulo: 'Entradas e saídas' },
];

function Pilulas<T extends string | number>({ opcoes, valor, aoTrocar, rotulo }: { opcoes: { id: T; rotulo: string }[]; valor: T; aoTrocar: (v: T) => void; rotulo: string }) {
  return (
    <div role="group" aria-label={rotulo} className="inline-flex p-1 rounded-full bg-fg/[0.05] border border-line">
      {opcoes.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={valor === o.id}
          onClick={() => aoTrocar(o.id)}
          className={`h-8 px-3.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${valor === o.id ? 'bg-fg text-surface' : 'text-fg-muted hover:text-fg'}`}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

/** Perguntas prontas para o "Fale com a Treeyo", respondidas com os números da previsão */
function sugestoesDe(f: Forecast): Sugestao[] {
  const fim = f.days[f.days.length - 1];
  const gasto = 100000;
  const sobra = f.lowest.balance - gasto;
  const maiorSaida = [...f.items].filter((i) => i.type !== 'INCOME').sort((a, b) => b.amount - a.amount)[0];
  return [
    {
      pergunta: 'Qual vai ser o dia mais apertado?',
      resposta: f.lowest.balance < f.balance
        ? `É ${dataComDia(f.lowest.date)}: o saldo fica em ${formatarCentavos(f.lowest.balance)}.${f.lowest.balance < 0 ? ' Ele fica negativo, então vale mudar a data de alguma saída ou antecipar um recebimento.' : ''}`
        : `Nenhum: até ${dataCurta(f.until)} o saldo não fica abaixo do de hoje (${formatarCentavos(f.balance)}).`,
    },
    {
      pergunta: `Quanto vou ter em ${dataCurta(f.until)}?`,
      resposta: `Por volta de ${formatarCentavos(f.endBalance)}${fim && fim.high !== fim.low ? `, podendo ficar entre ${formatarCentavos(fim.low)} e ${formatarCentavos(fim.high)}` : ''}. ${f.confidence}% do que se move até lá já está lançado ou se repete todo mês.`,
    },
    {
      pergunta: 'Posso gastar R$ 1.000 agora?',
      resposta: sobra >= 0
        ? `Pode. Mesmo no dia mais apertado (${dataCurta(f.lowest.date)}) ainda sobrariam ${formatarCentavos(sobra)}.`
        : `Melhor esperar: em ${dataCurta(f.lowest.date)} o saldo ficaria em ${formatarCentavos(sobra)}.`,
    },
    {
      pergunta: 'Qual a maior conta que vem por aí?',
      resposta: maiorSaida
        ? `${maiorSaida.category}: ${formatarCentavos(maiorSaida.amount)} em ${dataComDia(maiorSaida.date)}${maiorSaida.certainty === 'probable' ? ' (ainda não lançada; a Treeyo pode lançar para você em "O que vem por aí")' : ''}.`
        : `Não há nenhuma conta lançada ou que se repete até ${dataCurta(f.until)}.`,
    },
  ];
}

function SemLancamentos() {
  return (
    <motion.div variants={itemVariants} className="mt-10 md:mt-6 mx-auto max-w-md w-full rounded-[22px] bg-card border border-line p-8 flex flex-col items-center text-center">
      <span className="w-14 h-14 rounded-full bg-[#1fba11]/12 text-marca flex items-center justify-center">
        <CalendarClock size={26} strokeWidth={1.75} />
      </span>
      <h2 className="mt-4 text-lg font-medium text-fg">A previsão começa no primeiro lançamento</h2>
      <p className="mt-2 text-sm text-fg-muted">
        Registre o que entra e o que sai. A Treeyo prevê seu saldo dia a dia, avisa antes de apertar e lança as contas fixas por você.
      </p>
      <Link to={ROUTES.lancamento} className="mt-6 h-10 px-5 rounded-full bg-brand text-brand-ink text-sm font-semibold inline-flex items-center gap-2 hover:bg-brand-strong transition-colors">
        <Plus size={16} /> Registrar lançamento
      </Link>
    </motion.div>
  );
}

function Fluxo({ f, horizonte, aoTrocarHorizonte, carregandoOutro }: { f: Forecast; horizonte: Horizon; aoTrocarHorizonte: (h: Horizon) => void; carregandoOutro: boolean }) {
  const [modo, setModo] = useState<Modo>('saldo');
  const [conversa, setConversa] = useState(false);
  const sugestoes = useMemo(() => sugestoesDe(f), [f]);

  return (
    <div className={`flex flex-col gap-6 pt-2 transition-opacity ${carregandoOutro ? 'opacity-60' : ''}`}>
      {/* Nasce quando os dados chegam (a entrada da página já terminou); título à esquerda, como no modelo */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 200, damping: 24 }}
        className="flex flex-col lg:flex-row lg:items-end gap-5 lg:gap-10"
      >
        <h1 className="hidden md:block shrink-0 lg:self-start lg:-mt-2 text-fg font-light text-[32px] xl:text-[40px] leading-[1.05] tracking-[-0.02em]">
          Fluxo de caixa<br />projetado
        </h1>
        <div className="flex-1 min-w-0">
          <FaixaTopo f={f} />
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6">
        <div className="lg:col-span-3 min-w-0 order-2 lg:order-1">
          <CartoesLado f={f} />
        </div>

        <motion.section {...revelarAoRolar(0)} aria-label="Gráfico do fluxo" className="lg:col-span-9 min-w-0 order-1 lg:order-2 rounded-[28px] bg-card border border-line p-4 md:p-6">
          <div className="flex flex-wrap items-center gap-2 md:gap-3">
            <Pilulas opcoes={MODOS} valor={modo} aoTrocar={setModo} rotulo="O que mostrar" />
            <Pilulas opcoes={HORIZONTES} valor={horizonte} aoTrocar={aoTrocarHorizonte} rotulo="Até quando" />
            <BotaoTreeyo aoAbrir={() => setConversa(true)} className="ml-auto" />
          </div>
          <div className="mt-6">
            <Grafico key={`${modo}-${f.horizon}`} f={f} modo={modo} />
          </div>
          {modo === 'movimento' && (
            <div className="mt-3 flex gap-4 text-[11px] text-fg-subtle">
              <span className="inline-flex items-center gap-1.5"><span className="w-3 h-0.5 rounded-full bg-[#1fba11]" /> Entra</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-3 h-0.5 rounded-full bg-fg/55" /> Sai</span>
              <span>por semana</span>
            </div>
          )}
        </motion.section>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 lg:gap-6">
        <Avisos f={f} />
        <OQueVem f={f} />
      </div>

      <PainelTreeyo aberto={conversa} aoFechar={() => setConversa(false)} assunto="o seu fluxo projetado" sugestoes={sugestoes} />
    </div>
  );
}

// Fluxo de Caixa Projetado: o saldo dia a dia daqui até 6 meses, pronto da API.
// Abre em modo foco: a sidebar vira bolinhas que formam a pílula do menu no topo (como o Calendário da DRE).
const FluxoProjetado = () => {
  const [horizonte, setHorizonte] = useState<Horizon>(90);
  const consulta = useFluxo(horizonte);
  const { setModoFoco } = useLayout();

  useEffect(() => {
    setModoFoco(true);
    return () => setModoFoco(false);
  }, [setModoFoco]);

  const f = consulta.data;
  let corpo;
  if (!f) {
    corpo = consulta.error
      ? <SemConexao mensagem={consulta.error.message} aoTentarDeNovo={() => void consulta.refetch()} />
      : <Carregando />;
  } else if (f.history.every((h) => h.balance === 0) && f.items.length === 0 && f.estimate === null) {
    corpo = <SemLancamentos />;
  } else {
    corpo = <Fluxo f={f} horizonte={horizonte} aoTrocarHorizonte={setHorizonte} carregandoOutro={consulta.isPlaceholderData} />;
  }

  return (
    <div className="relative w-full">
      <div aria-hidden="true" className="md:hidden pointer-events-none absolute -top-4 -inset-x-4 h-[420px]" style={{ background: 'radial-gradient(90% 70% at 50% 0%, rgba(31,186,17,0.36) 0%, rgba(31,186,17,0.1) 45%, transparent 75%)' }} />
      <GlowTopo />

      <PageHeaderMobile titulo="Fluxo Projetado" modulo="geral" />

      <motion.div className="relative w-full max-w-[1600px] mx-auto flex flex-col pb-10" initial="hidden" animate="visible" variants={containerVariants}>
        <PageHeaderDesktop titulo="Fluxo de caixa projetado" modulo="geral" variants={itemVariants} fixo tituloNoCorpo />
        {corpo}
        <EsfumadoInferior />
      </motion.div>
    </div>
  );
};

export default FluxoProjetado;
