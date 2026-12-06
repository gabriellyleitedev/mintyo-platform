import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ROUTES } from '@/constants/navigation';
import { itemVariants } from '@/utils/animations';

const ABAS = [
  { rota: ROUTES.evolucaoSaldo, rotulo: 'Evolução' },
  { rota: ROUTES.fluxoProjetado, rotulo: 'Próximos meses' },
  { rota: ROUTES.lancamento, rotulo: 'Extrato' },
] as const;

/** As visões do Dinheiro: como o saldo andou, o que vem pela frente e o extrato */
export default function AbasCaixa() {
  return (
    <motion.nav variants={itemVariants} aria-label="Dinheiro" className="relative z-10 flex mt-1 mb-4 md:mb-5">
      <div className="flex gap-1 rounded-full bg-fg/[0.04] border border-line p-1">
        {ABAS.map((a) => (
          <NavLink
            key={a.rota}
            to={a.rota}
            end
            className={({ isActive }) =>
              `h-8 px-4 rounded-full text-xs font-medium whitespace-nowrap inline-flex items-center transition-colors ${isActive ? 'bg-fg text-surface' : 'text-fg-muted hover:text-fg'}`
            }
          >
            {a.rotulo}
          </NavLink>
        ))}
      </div>
    </motion.nav>
  );
}
