import { useState } from 'react';
import { motion } from 'framer-motion';
import { HandCoins, MessageCircle, Mic, PartyPopper } from 'lucide-react';
import GlowTopo from '@/components/ui/GlowTopo';
import { Carregando, SemConexao } from '@/components/ui/EstadoPainel';
import { PageHeaderDesktop, PageHeaderMobile } from '@/components/layout/PageHeader';
import { usePreferencias } from '@/context/PreferenciasContext';
import { formatarCentavos } from '@/domain/dinheiro';
import { useAssistente } from '@/features/assistente/AssistenteContext';
import { CartaoRascunho } from '@/features/assistente/Presenca';
import SaldoCard from '@/features/dashboard/SaldoCard';
import { ProximosDias } from '@/features/dashboard/ProximosDias';
import { MovimentacoesRecentes, ResumoDoMes } from '@/features/dashboard/ResumoCelular';
import { useResumoFinanceiro } from '@/features/dashboard/useResumoFinanceiro';
import { dataLocalISO } from '@/domain/datas';
import Acao from '@/features/hoje/Acao';
import { useHoje, type TodayBoard } from '@/features/hoje/useHoje';
import { containerVariants, itemVariants } from '@/utils/animations';

const COR = { good: 'text-marca', warn: 'text-amber-400', bad: 'text-red-400' } as const;

function saudacao(nome: string) {
  const hora = new Date().getHours();
  const oi = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  return nome ? `${oi}, ${nome}` : oi;
}

/** O veredito do caixa numa frase e os botões para falar ou escrever (a voz acende a Aura na tela inteira) */
function Nucleo({ b, nome }: { b: TodayBoard; nome: string }) {
  const { modo, ativarVoz, abrirChat } = useAssistente();

  return (
    <motion.section variants={itemVariants} aria-label="Como está o seu caixa" className="relative flex flex-col items-center text-center">
      <p className="mt-6 text-sm text-fg-subtle">{saudacao(nome)}</p>
      <h2 className={`mt-1 text-2xl md:text-[28px] font-semibold tracking-tight leading-tight ${COR[b.verdict.tone]}`}>{b.verdict.title}</h2>
      <p className="mt-2 max-w-sm text-sm text-fg-muted">{b.verdict.detail}</p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={ativarVoz}
          aria-pressed={modo !== 'parado'}
          className="h-10 px-4 rounded-full bg-brand text-brand-ink text-sm font-semibold inline-flex items-center gap-2 hover:bg-brand-strong transition-colors"
        >
          <Mic size={16} /> {modo !== 'parado' ? 'Desligar' : 'Fale com a Mintyo'}
        </button>
        <button type="button" onClick={() => abrirChat()} className="h-10 px-4 rounded-full bg-fg/[0.06] text-fg text-sm font-medium inline-flex items-center gap-2 hover:bg-fg/[0.1] transition-colors">
          <MessageCircle size={16} /> Escrever
        </button>
      </div>
    </motion.section>
  );
}

/** O número que vende: dinheiro que voltou para o caixa depois de a Mintyo cobrar */
function Recuperado({ b }: { b: TodayBoard }) {
  const { month, count, charging } = b.recovered;
  const vazio = month === 0 && charging === 0;
  return (
    <motion.div variants={itemVariants} className={`rounded-[22px] cartao-invertido flex items-center gap-4 ${vazio ? 'p-3.5' : 'p-5'}`}>
      <span className="w-12 h-12 shrink-0 rounded-full bg-[#8ccf1d]/20 text-[#8ccf1d] flex items-center justify-center">
        <HandCoins size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs opacity-60">Recuperado este mês</p>
        <p className={`font-semibold tabular-nums leading-tight ${vazio ? 'text-xl' : 'text-2xl md:text-3xl'}`}>{formatarCentavos(month)}</p>
        <p className="text-xs opacity-60">
          {count
            ? `${count} ${count === 1 ? 'cliente pagou' : 'clientes pagaram'} depois que a Mintyo cobrou`
            : 'Cobre um atrasado pela Mintyo e acompanhe aqui o que voltou'}
          {charging > 0 && ` · ${formatarCentavos(charging)} em cobrança`}
        </p>
      </div>
    </motion.div>
  );
}

function Acoes({ b }: { b: TodayBoard }) {
  const { rascunhos, confirmar, descartar } = useAssistente();
  const [todas, setTodas] = useState(false);
  const visiveis = todas ? b.actions : b.actions.slice(0, 3);
  return (
    <section aria-label="O que fazer agora" className="flex flex-col gap-3">
      <motion.h2 variants={itemVariants} className="px-1 text-xs font-semibold uppercase tracking-[0.12em] text-fg-subtle">
        O que fazer agora
      </motion.h2>
      {rascunhos.map((r) => <CartaoRascunho key={r.id} r={r} aoConfirmar={() => confirmar(r.id)} aoDescartar={() => descartar(r.id)} />)}
      {b.actions.length ? (
        <>
          {visiveis.map((a, i) => <Acao key={`${a.kind}-${a.title}`} a={a} hoje={b.today} ordem={i} />)}
          {b.actions.length > 3 && (
            <button type="button" onClick={() => setTodas((v) => !v)} className="self-center text-sm text-fg-muted hover:text-fg transition-colors">
              {todas ? 'Mostrar menos' : `Ver mais ${b.actions.length - 3}`}
            </button>
          )}
        </>
      ) : (
        <motion.div variants={itemVariants} className="rounded-[22px] bg-card border border-line p-6 text-center">
          <PartyPopper size={22} className="mx-auto text-marca" />
          <p className="mt-2 text-sm text-fg">Nada pedindo sua atenção agora.</p>
          <p className="text-xs text-fg-muted">A Mintyo segue de olho e avisa aqui quando tiver dinheiro para cobrar ou para economizar.</p>
        </motion.div>
      )}
    </section>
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
    <div className="relative w-full">
      <GlowTopo />
      <PageHeaderMobile titulo="Visão Geral" modulo="geral" />
      <motion.div key={b ? "pronto" : "carregando"} className="relative w-full max-w-[1600px] mx-auto flex flex-col pb-10" initial="hidden" animate="visible" variants={containerVariants}>
        <PageHeaderDesktop titulo="Visão Geral" modulo="geral" variants={itemVariants} />
        {!b ? (
          consulta.error ? <SemConexao mensagem={consulta.error.message} aoTentarDeNovo={() => void consulta.refetch()} /> : <Carregando />
        ) : (
          <div className="mt-2 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* No celular tudo vira uma coluna só, com o que fazer agora logo depois da frase; no monitor são duas colunas */}
            <div className="max-lg:contents lg:col-span-5 lg:flex lg:flex-col lg:gap-6 min-w-0">
              <div className="max-lg:order-1"><Nucleo b={b} nome={nome} /></div>
              {resumo && <div className="max-lg:order-2"><SaldoCard resumo={resumo} /></div>}
              {resumo && <div className="max-lg:order-5"><ProximosDias resumo={resumo} /></div>}
              {resumo && <div className="max-lg:order-6"><ResumoDoMes resumo={resumo} hoje={hoje} /></div>}
              {resumo && <div className="max-lg:order-7"><MovimentacoesRecentes itens={resumo.ultimos} /></div>}
            </div>
            <div className="max-lg:contents lg:col-span-7 lg:flex lg:flex-col lg:gap-5 min-w-0">
              <div className="max-lg:order-3"><Recuperado b={b} /></div>
              <div className="max-lg:order-4"><Acoes b={b} /></div>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
