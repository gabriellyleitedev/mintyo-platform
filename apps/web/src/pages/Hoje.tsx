import { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronRight, MessageCircle, Mic } from 'lucide-react';
import GlowTopo from '@/components/ui/GlowTopo';
import { Carregando, SemConexao } from '@/components/ui/EstadoPainel';
import { PageHeaderDesktop, PageHeaderMobile } from '@/components/layout/PageHeader';
import { formatarCentavos } from '@/domain/dinheiro';
import { usePreferencias } from '@/context/PreferenciasContext';
import { useAssistente } from '@/features/assistente/AssistenteContext';
import { CartaoRascunho } from '@/features/assistente/Presenca';
import { useResumoFinanceiro } from '@/features/dashboard/useResumoFinanceiro';
import { dataLocalISO } from '@/domain/datas';
import DetalheAcao from '@/features/hoje/Acao';
import { GraficoSaldo } from '@/features/hoje/GraficoSaldo';
import { CARTAO, Folha, Numeros } from '@/features/hoje/Numeros';
import { periodoDoDia } from '@/features/assistente/reencontro';
import { useHoje, type TodayBoard } from '@/features/hoje/useHoje';
import { animacaoDeCartao, containerVariants, itemVariants } from '@/utils/animations';


function saudacao(nome: string) {
  const oi = periodoDoDia(new Date().getHours());
  return nome ? `${oi}, ${nome}!` : `${oi}!`;
}

/** Primeira parte leve, o resto em destaque: antes do valor em R$, ou depois das duas primeiras palavras */
function partirFrase(frase: string): [string, string] {
  const valor = frase.indexOf('R$');
  const corte = valor > 0 ? valor : frase.split(' ').slice(0, 2).join(' ').length;
  return [frase.slice(0, corte).trim(), frase.slice(corte).trim()];
}

function Nucleo({ b, nome }: { b: TodayBoard; nome: string }) {
  const { modo, ativarVoz, abrirChat } = useAssistente();
  const [abertura, destaque] = partirFrase(b.verdict.title);
  const [, valor, resto] = destaque.match(/^(R\$\s?[\d.,]+)\s*(.*)$/) ?? [destaque, destaque, ''];

  return (
    <motion.section variants={itemVariants} aria-label="Como está o seu caixa" data-assistente="overview.balance" className="mt-3 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm text-fg-subtle">{saudacao(nome)}</p>
        <h2 className="mt-3 lg:mt-2 text-[min(7.4vw,32px)] md:text-[36px] lg:text-[30px] [@media(max-height:760px)]:lg:text-[26px] tracking-[-0.03em] leading-[1.2] lg:leading-[1.12] text-fg">
          <span className="font-extralight">{abertura}</span>{' '}
          <span className="font-semibold">{valor}</span>
          {resto && <><span className="max-lg:hidden">{' '}</span><span className="font-semibold max-lg:mt-1 max-lg:block">{resto}</span></>}
        </h2>
        <p className="mt-1 text-sm text-fg-muted max-lg:hidden [@media(max-height:760px)]:hidden">{b.verdict.detail}</p>
      </div>
      <div data-tour="falar" className="flex shrink-0 gap-2">
        <button
          type="button"
          onClick={ativarVoz}
          aria-pressed={modo !== 'parado'}
          className="h-10 px-4 rounded-full bg-brand text-brand-ink text-sm font-semibold inline-flex items-center gap-2 hover:bg-brand-strong transition-colors"
        >
          <Mic size={16} /> {modo !== 'parado' ? 'Desligar' : 'Fale com a Mintyo'}
        </button>
        <button type="button" onClick={() => abrirChat()} className="h-10 px-4 rounded-full border border-line text-fg text-sm font-medium inline-flex items-center gap-2 hover:bg-fg/[0.06] transition-colors">
          <MessageCircle size={16} /> Escrever
        </button>
      </div>
    </motion.section>
  );
}

function Acoes({ b }: { b: TodayBoard }) {
  const { rascunhos, confirmar, descartar } = useAssistente();
  const [aberta, setAberta] = useState<string | null>(null);
  const acao = b.actions.find((a) => a.title === aberta);
  return (
    <motion.section {...animacaoDeCartao(2)} aria-label="O que fazer agora" data-assistente="overview.queue" className={`${CARTAO} h-full flex flex-col overflow-hidden max-lg:!border-0 max-lg:!bg-transparent max-lg:!shadow-none`}>
      <div className="px-5 py-4">
        <h2 className="text-sm font-medium text-fg">O que fazer agora</h2>
        {b.recovered.month > 0 && <p className="mt-0.5 text-xs text-marca">{formatarCentavos(b.recovered.month)} recuperados este mês</p>}
      </div>
      {rascunhos.length > 0 && (
        <div className="px-3 pb-3 flex flex-col gap-2">
          {rascunhos.map((r) => <CartaoRascunho key={r.id} r={r} aoConfirmar={() => confirmar(r.id)} aoDescartar={() => descartar(r.id)} />)}
        </div>
      )}
      {b.actions.length ? (
        <ul className="flex-1 flex flex-col divide-y divide-line border-t border-line lg:min-h-0 lg:overflow-y-auto">
          {b.actions.map((a) => (
            <li key={`${a.kind}-${a.title}`} className="flex-1 flex">
              <button type="button" onClick={() => setAberta(a.title)} className="group w-full flex items-center gap-3 px-5 py-3 max-lg:py-4 text-left cursor-pointer hover:bg-fg/[0.03] transition-colors">
                <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${a.tone === 'bad' ? 'bg-red-400' : 'bg-amber-400'}`} />
                <span className="min-w-0 flex-1 text-sm text-fg leading-snug">{a.title}</span>
                <ChevronRight size={14} className="shrink-0 text-fg-subtle group-hover:translate-x-0.5 transition-transform" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex-1 grid place-items-center border-t border-line p-6 text-center text-sm text-fg-muted">Nada pedindo sua atenção agora.</p>
      )}
      <Folha titulo={acao?.title ?? ''} aberto={!!acao} aoFechar={() => setAberta(null)}>
        {acao && <DetalheAcao a={acao} hoje={b.today} />}
      </Folha>
    </motion.section>
  );
}

// Hoje: como está o caixa, quanto voltou depois de cobrar e o que fazer agora, com o porquê e o melhor a fazer
export default function Hoje() {
  const consulta = useHoje();
  const hoje = dataLocalISO();
  const resumo = useResumoFinanceiro(hoje).data;
  const { preferencias } = usePreferencias();
  const { nomePessoa } = useAssistente();
  const nome = nomePessoa || preferencias.apelido;
  const b = consulta.data;

  return (
    <div className="relative w-full lg:flex lg:h-[min(calc(100dvh-4rem),820px)] lg:min-h-[460px] lg:flex-col">
      <GlowTopo />
      <PageHeaderMobile titulo="Visão Geral" modulo="geral" />
      <motion.div key={b && resumo ? "pronto" : "carregando"} className="relative w-full max-w-[1600px] mx-auto flex flex-col pb-4 lg:min-h-0 lg:flex-1 lg:pb-0" initial="hidden" animate="visible" variants={containerVariants}>
        <PageHeaderDesktop titulo="Visão Geral" modulo="geral" variants={itemVariants} fixo />
        {!b ? (
          consulta.error ? <SemConexao mensagem={consulta.error.message} aoTentarDeNovo={() => void consulta.refetch()} /> : <Carregando />
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-12 lg:grid-rows-[auto_auto_minmax(0,1fr)] [@media(max-height:760px)]:lg:gap-3">
            <div className="order-1 flex flex-col gap-8 max-lg:sticky max-lg:top-0 max-lg:pb-10 lg:contents">
              <div className="lg:col-span-12 lg:order-1"><Nucleo b={b} nome={nome} /></div>
              {resumo && <div className="lg:col-span-8 lg:order-3 min-w-0 lg:min-h-0"><GraficoSaldo resumo={resumo} /></div>}
            </div>
            {/* No celular, os números e as ações viram uma folha que sobe cobrindo o saldo e o gráfico */}
            <div className="order-2 flex flex-col gap-6 max-lg:relative max-lg:z-10 max-lg:mt-2 max-lg:px-4 md:max-lg:px-8 max-lg:pt-7 max-lg:pb-40 max-lg:-mx-4 md:max-lg:-mx-8 max-lg:-mb-32 md:max-lg:-mb-12 md:max-lg:pb-16 lg:contents">
              <div aria-hidden className="vidro-apple !absolute inset-0 -z-10 rounded-t-[28px] lg:hidden" />
              {resumo && <div className="lg:col-span-12 lg:order-2 min-w-0"><Numeros resumo={resumo} /></div>}
              <div className="lg:col-span-4 lg:order-4 min-w-0 lg:min-h-0"><Acoes b={b} /></div>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
