import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Sprout } from 'lucide-react';
import EsfumadoInferior from '@/components/ui/EsfumadoInferior';
import GlowTopo from '@/components/ui/GlowTopo';
import { Carregando, SemConexao } from '@/components/ui/EstadoPainel';
import { PageHeaderMobile, PageHeaderDesktop } from '@/components/layout/PageHeader';
import { ROUTES } from '@/constants/navigation';
import BarraFixa from '@/features/resultado/BarraFixa';
import CartaoSaldo, { PERIODOS, type Periodo } from '@/features/saldo/CartaoSaldo';
import { OQueMexeu } from '@/features/saldo/Detalhes';
import PainelLateral from '@/features/saldo/PainelLateral';
import { CartoesTopo, Pecas } from '@/features/saldo/Resumo';
import Trilha from '@/features/saldo/Trilha';
import { useJornada } from '@/features/saldo/useJornada';
import type { Journey } from '@/api/types';
import { containerVariants, itemVariants } from '@/utils/animations';

function SemLancamentos() {
  return (
    <motion.div variants={itemVariants} className="mt-10 md:mt-6 mx-auto max-w-md w-full rounded-[22px] bg-card border border-line p-8 flex flex-col items-center text-center">
      <span className="w-14 h-14 rounded-full bg-[#1fba11]/12 text-marca flex items-center justify-center">
        <Sprout size={26} strokeWidth={1.75} />
      </span>
      <h2 className="mt-4 text-lg font-medium text-fg">Sua jornada começa no primeiro lançamento</h2>
      <p className="mt-2 text-sm text-fg-muted">
        Registre o que entrou e o que saiu. A Treeyo mostra quanto você cresceu, o que mexeu no saldo e lança as contas fixas por você.
      </p>
      <Link to={ROUTES.lancamento} className="mt-6 h-10 px-5 rounded-full bg-brand text-brand-ink text-sm font-semibold inline-flex items-center gap-2 hover:bg-brand-strong transition-colors">
        <Plus size={16} /> Registrar lançamento
      </Link>
    </motion.div>
  );
}

function Jornada({ j }: { j: Journey }) {
  const [periodo, setPeriodo] = useState<Periodo>(6);
  const [escolhido, setEscolhido] = useState<string | null>(null);

  const meses = periodo === 0 ? j.months : j.months.slice(-periodo);
  // O mês escolhido some do gráfico ao encurtar o período: volta para o mês atual
  const mes = meses.find((m) => m.month === escolhido) ?? meses[meses.length - 1];
  const anterior = j.months[j.months.findIndex((m) => m.month === mes.month) - 1];
  // Saldo no fim do mês anterior ao período (0 quando o período começa no primeiro mês)
  const saldoAntes = j.months[j.months.length - meses.length - 1]?.endBalance ?? 0;

  return (
    <>
      <BarraFixa>
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 24 }}
          className="py-1"
        >
          <Trilha j={j} />
        </motion.div>
      </BarraFixa>

      <div className="pt-4 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 flex flex-col gap-6 min-w-0">
          <CartoesTopo j={j} />

          <div className="flex flex-wrap items-center justify-between gap-3 -mb-1">
            <h2 className="text-lg md:text-xl font-medium text-fg flex items-baseline gap-[0.3em] whitespace-nowrap">
              Sua evolução com
              {/* A logo no lugar da palavra, na altura das letras da frase. O PNG tem ~12% de sobra
                  transparente nas laterais (208 e 223 px de 1678): as margens negativas tiram essa sobra */}
              <img src="/logo.png" alt="Treeyo" className="h-[1.6em] w-auto self-center -ml-[0.62em] -mr-[0.71em] translate-y-[0.04em]" />
            </h2>
            <div role="group" aria-label="Período" className="inline-flex p-1 rounded-full bg-card border border-line">
              {PERIODOS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={periodo === p.id}
                  onClick={() => setPeriodo(p.id)}
                  className={`h-8 px-3.5 rounded-full text-xs font-medium transition-colors ${periodo === p.id ? 'bg-fg text-surface' : 'text-fg-muted hover:text-fg'}`}
                >
                  {p.rotulo}
                </button>
              ))}
            </div>
          </div>

          {/* Mosaico, como no modelo: o cartão em destaque, o que mexeu ao lado e as peças cinza embaixo */}
          <div className="flex flex-col gap-3 md:gap-4">
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 md:gap-4">
              <CartaoSaldo meses={meses} saldoAntes={saldoAntes} escolhido={mes.month} aoEscolher={setEscolhido} className="xl:col-span-7 min-h-[250px] xl:min-h-[268px]" />
              <OQueMexeu mes={mes} anterior={anterior} className="xl:col-span-5" />
            </div>
            <Pecas j={j} />
          </div>
        </div>
        <div className="lg:col-span-4 min-w-0">
          <PainelLateral j={j} />
        </div>
      </div>
    </>
  );
}

// Evolução do Saldo: a jornada desde o primeiro lançamento até hoje, pronta da API.
const EvolucaoSaldo = () => {
  const consulta = useJornada();
  const r = consulta.data;

  let corpo;
  if (!r) {
    corpo = consulta.error
      ? <SemConexao mensagem={consulta.error.message} aoTentarDeNovo={() => void consulta.refetch()} />
      : <Carregando />;
  } else if (r.journey === null) {
    corpo = <SemLancamentos />;
  } else {
    corpo = <Jornada j={r.journey} />;
  }

  return (
    <div className="relative w-full">
      {/* Celular: luz verde do topo, atrás do cabeçalho */}
      <div aria-hidden="true" className="md:hidden pointer-events-none absolute -top-4 -inset-x-4 h-[420px]" style={{ background: 'radial-gradient(90% 70% at 50% 0%, rgba(31,186,17,0.36) 0%, rgba(31,186,17,0.1) 45%, transparent 75%)' }} />
      <GlowTopo />

      <PageHeaderMobile titulo="Evolução do Saldo" modulo="saldo" />

      <motion.div className="relative w-full max-w-[1600px] mx-auto flex flex-col pb-10" initial="hidden" animate="visible" variants={containerVariants}>
        <PageHeaderDesktop titulo="Evolução do Saldo" modulo="saldo" variants={itemVariants} fixo />
        {corpo}
        <EsfumadoInferior />
      </motion.div>
    </div>
  );
};

export default EvolucaoSaldo;
