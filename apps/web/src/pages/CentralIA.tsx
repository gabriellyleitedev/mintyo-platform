import { motion } from 'framer-motion';
import GlowTopo from '@/components/ui/GlowTopo';
import { Carregando, SemConexao } from '@/components/ui/EstadoPainel';
import { PageHeaderMobile, PageHeaderDesktop } from '@/components/layout/PageHeader';
import Aprovacoes from '@/features/central/Aprovacoes';
import FeitoPelaIA from '@/features/central/FeitoPelaIA';
import Palco from '@/features/central/Palco';
import Sugestoes from '@/features/central/Sugestoes';
import { useCentral } from '@/features/central/useCentral';
import { containerVariants, itemVariants } from '@/utils/animations';

// Central da IA: o que a IA fez, o que ela sugere e o que espera a sua aprovação
const CentralIA = () => {
  const consulta = useCentral();
  const c = consulta.data;

  let corpo;
  if (!c) {
    corpo = consulta.error
      ? <SemConexao mensagem={consulta.error.message} aoTentarDeNovo={() => void consulta.refetch()} />
      : <Carregando />;
  } else {
    corpo = (
      <div className="flex flex-col gap-8">
        <Palco c={c} />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          <FeitoPelaIA feito={c.done} />
          <div className="lg:col-span-2 min-w-0">
            <Sugestoes sugestoes={c.suggestions} />
          </div>
        </div>
        <Aprovacoes aprovacoes={c.approvals} hoje={c.today} />
      </div>
    );
  }

  return (
    <div className="relative w-full">
      <div aria-hidden="true" className="md:hidden pointer-events-none absolute -top-4 -inset-x-4 h-[420px]" style={{ background: 'radial-gradient(90% 70% at 50% 0%, rgba(140,207,29,0.36) 0%, rgba(140,207,29,0.1) 45%, transparent 75%)' }} />
      <GlowTopo />

      <PageHeaderMobile titulo="Central da IA" modulo="geral" />

      <motion.div className="relative w-full max-w-[1600px] mx-auto flex flex-col pb-10" initial="hidden" animate="visible" variants={containerVariants}>
        <PageHeaderDesktop titulo="Central da IA" modulo="geral" variants={itemVariants} fixo subtitulo="O que a Mintyo fez, o que ela sugere e o que espera você" />
        <div className="mt-4 md:mt-2">{corpo}</div>
      </motion.div>
    </div>
  );
};

export default CentralIA;
