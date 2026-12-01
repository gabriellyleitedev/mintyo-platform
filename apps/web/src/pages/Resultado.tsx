import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BarChart3, CalendarDays, ChevronLeft, ChevronRight, Download, PieChart, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import GlowTopo from '@/components/ui/GlowTopo';
import { Carregando, SemConexao } from '@/components/ui/EstadoPainel';
import { PageHeaderMobile, PageHeaderDesktop } from '@/components/layout/PageHeader';
import { useLayout } from '@/components/layout/contextoLayout';
import { ROUTES } from '@/constants/navigation';
import type { MonthResult } from '@/api/types';
import { useLancamentos } from '@/context/LancamentosContext';
import { planilhaDoContador } from '@/domain/contador';
import { dataLocalISO } from '@/domain/datas';
import { baixarArquivo } from '@/utils/dadosLocais';
import { mesExtenso } from '@/features/saldo/formato';
import Analise from '@/features/resultado/Analise';
import BarraFixa from '@/features/resultado/BarraFixa';
import Calendario from '@/features/resultado/Calendario';
import { somarMeses, useResultado } from '@/features/resultado/useResultado';
import { containerVariants, itemVariants } from '@/utils/animations';

type Aba = 'analise' | 'calendario';
const ABAS: { id: Aba; rotulo: string; Icone: typeof BarChart3 }[] = [
  { id: 'analise', rotulo: 'Análise', Icone: BarChart3 },
  { id: 'calendario', rotulo: 'Calendário', Icone: CalendarDays },
];

function Abas({ aba, aoTrocar }: { aba: Aba; aoTrocar: (a: Aba) => void }) {
  return (
    <div role="tablist" aria-label="Visões do resultado" className="inline-flex p-1 rounded-full bg-card border border-line">
      {ABAS.map(({ id, rotulo, Icone }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={aba === id}
          onClick={() => aoTrocar(id)}
          className={`h-9 px-4 rounded-full text-sm font-medium inline-flex items-center gap-2 transition-colors ${
            aba === id ? 'bg-fg text-surface' : 'text-fg-muted hover:text-fg'
          }`}
        >
          <Icone size={15} /> {rotulo}
        </button>
      ))}
    </div>
  );
}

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

// O mês na tela vira uma planilha para mandar ao contador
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
  return (
    <motion.div variants={itemVariants} className="mt-10 md:mt-6 mx-auto max-w-md w-full rounded-[22px] bg-card border border-line p-8 flex flex-col items-center text-center">
      <span className="w-14 h-14 rounded-full bg-[#8ccf1d]/12 text-marca flex items-center justify-center">
        <PieChart size={26} strokeWidth={1.75} />
      </span>
      <h2 className="mt-4 text-lg font-medium text-fg">Seu lucro aparece aqui</h2>
      <p className="mt-2 text-sm text-fg-muted">
        Registre o que entrou e o que saiu e veja, mês a mês, quanto sobrou, para onde foi o dinheiro e o que vence em cada dia.
      </p>
      <Link to={ROUTES.lancamento} className="mt-6 h-10 px-5 rounded-full bg-brand text-brand-ink text-sm font-semibold inline-flex items-center gap-2 hover:bg-brand-strong transition-colors">
        <Plus size={16} /> Registrar lançamento
      </Link>
    </motion.div>
  );
}

// Resultado (DRE): quanto entrou, saiu e sobrou de lucro no mês (aba Análise) e o mês dia a dia (aba Calendário).
const Resultado = () => {
  const [mes, setMes] = useState<string | null>(null);
  const [aba, setAba] = useState<Aba>('analise');
  const [hoje] = useState(dataLocalISO);
  const consulta = useResultado(mes);

  // Calendário em modo foco: a sidebar sai e o menu sobe para o cabeçalho; ao sair, volta tudo
  const { setModoFoco } = useLayout();
  useEffect(() => {
    setModoFoco(aba === 'calendario');
    return () => setModoFoco(false);
  }, [aba, setModoFoco]);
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
            className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <Abas aba={aba} aoTrocar={setAba} />
            <div className="flex flex-wrap items-center gap-2">
              <ExportarContador r={r} />
              <SeletorMes r={r} aoTrocar={setMes} />
            </div>
          </motion.div>
        </BarraFixa>
        <div className={`pt-2 ${consulta.isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}`}>
          {aba === 'analise' ? <Analise r={r} /> : <Calendario mes={r.month} hoje={hoje} />}
        </div>
      </>
    );
  }

  return (
    <div className="relative w-full">
      <div aria-hidden="true" className="md:hidden pointer-events-none absolute -top-4 -inset-x-4 h-[420px]" style={{ background: 'radial-gradient(90% 70% at 50% 0%, rgba(140,207,29,0.36) 0%, rgba(140,207,29,0.1) 45%, transparent 75%)' }} />
      <GlowTopo />

      <PageHeaderMobile titulo="Resultado (DRE)" modulo="dre" />

      <motion.div className="relative w-full max-w-[1600px] mx-auto flex flex-col pb-10" initial="hidden" animate="visible" variants={containerVariants}>
        <PageHeaderDesktop titulo="Resultado (DRE)" modulo="dre" variants={itemVariants} fixo />
        {corpo}
      </motion.div>
    </div>
  );
};

export default Resultado;
