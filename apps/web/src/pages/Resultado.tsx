import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Download, PieChart, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import GlowTopo from '@/components/ui/GlowTopo';
import { Carregando, SemConexao } from '@/components/ui/EstadoPainel';
import { PageHeaderMobile, PageHeaderDesktop } from '@/components/layout/PageHeader';
import { ROUTES } from '@/constants/navigation';
import type { MonthResult } from '@/api/types';
import { useLancamentos } from '@/context/LancamentosContext';
import { planilhaDoContador } from '@/domain/contador';
import { baixarArquivo } from '@/utils/dadosLocais';
import { mesExtenso } from '@/features/saldo/formato';
import { usePessoal } from '@/api/negocio';
import Analise from '@/features/resultado/Analise';
import { palavrasDoResultado } from '@/features/resultado/palavras';
import BarraFixa from '@/features/resultado/BarraFixa';
import { somarMeses, useResultado } from '@/features/resultado/useResultado';
import { containerVariants, itemVariants } from '@/utils/animations';

function SeletorMes({ r, aoTrocar }: { r: MonthResult; aoTrocar: (mes: string) => void }) {
  const podeVoltar = r.firstMonth !== null && r.month > r.firstMonth;
  const podeAvancar = r.month < r.currentMonth;
  const botao = 'w-9 h-9 rounded-full flex items-center justify-center text-fg-muted hover:text-fg hover:bg-fg/[0.06] transition-colors disabled:opacity-30 disabled:pointer-events-none';
  return (
    <div className="inline-flex items-center gap-1 p-1 rounded-full bg-card border border-line">
      <button type="button" className={botao} onClick={() => aoTrocar(somarMeses(r.month, -1))} disabled={!podeVoltar} aria-label="Mês anterior">
        <ChevronLeft size={18} />
      </button>
      <p className="min-w-[140px] text-center text-sm font-medium text-fg first-letter:uppercase" aria-live="polite">{mesExtenso(r.month)}</p>
      <button type="button" className={botao} onClick={() => aoTrocar(somarMeses(r.month, 1))} disabled={!podeAvancar} aria-label="Próximo mês">
        <ChevronRight size={18} />
      </button>
    </div>
  );
}

function ExportarContador({ r }: { r: MonthResult }) {
  const { lancamentos } = useLancamentos();
  const exportar = () => {
    const csv = planilhaDoContador(lancamentos, r.month, { receitas: r.income.total, despesas: r.expenses.total, investimentos: r.investments, resultado: r.result });
    baixarArquivo(`mintyo-${r.month}-para-o-contador.csv`, csv, 'text/csv;charset=utf-8');
    toast.success(`Planilha de ${mesExtenso(r.month)} baixada`);
  };
  return (
    <button
      type="button"
      onClick={exportar}
      className="h-11 px-4 rounded-full bg-card border border-line text-sm font-medium text-fg-muted hover:text-fg inline-flex items-center gap-2 transition-colors"
    >
      <Download size={15} /> Exportar para o contador
    </button>
  );
}

function SemLancamentos() {
  const palavras = palavrasDoResultado(usePessoal());
  return (
    <motion.div variants={itemVariants} className="mt-10 md:mt-6 mx-auto max-w-md w-full rounded-[22px] bg-card border border-line p-8 flex flex-col items-center text-center">
      <span className="w-14 h-14 rounded-full bg-[#8ccf1d]/12 text-marca flex items-center justify-center">
        <PieChart size={26} strokeWidth={1.75} />
      </span>
      <h2 className="mt-4 text-lg font-medium text-fg">{palavras.vazio}</h2>
      <p className="mt-2 text-sm text-fg-muted">
        Registre o que entrou e o que saiu e veja, mês a mês, quanto sobrou, para onde foi o dinheiro e o que vence em cada dia.
      </p>
      <Link to={ROUTES.lancamento} className="mt-6 h-10 px-5 rounded-full bg-brand text-brand-ink text-sm font-semibold inline-flex items-center gap-2 hover:bg-brand-strong transition-colors">
        <Plus size={16} /> Registrar lançamento
      </Link>
    </motion.div>
  );
}

const Resultado = () => {
  const palavras = palavrasDoResultado(usePessoal());
  const [mes, setMes] = useState<string | null>(null);
  const consulta = useResultado(mes);

  const r = consulta.data;

  let corpo;
  if (!r) {
    corpo = consulta.error
      ? <SemConexao mensagem={consulta.error.message} aoTentarDeNovo={() => void consulta.refetch()} />
      : <Carregando />;
  } else if (r.firstMonth === null) {
    corpo = <SemLancamentos />;
  } else {
    corpo = (
      <>
        <BarraFixa>
          {/* Animação própria: nasce depois que os dados chegam, quando a entrada da página já terminou */}
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 24 }}
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <SeletorMes r={r} aoTrocar={setMes} />
            <ExportarContador r={r} />
          </motion.div>
        </BarraFixa>
        <div className={`pt-2 ${consulta.isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}`}>
          <Analise r={r} />
        </div>
      </>
    );
  }

  return (
    <div className="relative w-full">
      <div aria-hidden="true" className="md:hidden pointer-events-none absolute -top-4 -inset-x-4 h-[420px]" style={{ background: 'radial-gradient(90% 70% at 50% 0%, rgba(140,207,29,0.36) 0%, rgba(140,207,29,0.1) 45%, transparent 75%)' }} />
      <GlowTopo />

      <PageHeaderMobile titulo={palavras.tela} modulo="dre" />

      <motion.div className="relative w-full max-w-[1600px] mx-auto flex flex-col pb-4 md:pb-0" initial="hidden" animate="visible" variants={containerVariants}>
        <PageHeaderDesktop titulo={palavras.tela} modulo="dre" variants={itemVariants} fixo />
        {corpo}
      </motion.div>
    </div>
  );
};

export default Resultado;
