import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { PanelLeftOpen, Search } from 'lucide-react';
import { NAV_ITEMS } from '@/constants/navigation';
import { chegadaDaBolinha } from './contasRevoada';

/** Rótulos curtos o bastante para caber numa pílula só */
const rotulo = (nome: string) => nome.replace(' (DRE)', '');

interface NavTopoProps {
  aoBuscar: () => void;
  /** Sai do modo foco e traz a sidebar de volta */
  aoMostrarMenu: () => void;
  /** Os ícones vêm voando do menu lateral (Revoada): cada um acende quando a bolinha chega */
  esperarBolinhas?: boolean;
}

// Menu do modo foco: a sidebar some e as telas viram uma pílula no centro do cabeçalho.
export default function NavTopo({ aoBuscar, aoMostrarMenu, esperarBolinhas = false }: NavTopoProps) {
  const { pathname } = useLocation();
  // Decide só na montagem: depois que as bolinhas pousam, a pílula fica como está
  const [comBolinhas] = useState(esperarBolinhas);

  return (
    <motion.nav
      aria-label="Menu"
      // Só opacidade na entrada: a pílula não pode se mexer enquanto as bolinhas miram nela
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="xl:absolute xl:left-1/2 xl:top-1/2 xl:-translate-x-1/2 xl:-translate-y-1/2 z-10 min-w-0 flex items-center gap-0.5 p-1 rounded-full vidro-escuro"
    >
      <button
        type="button"
        onClick={aoMostrarMenu}
        aria-label="Mostrar o menu lateral"
        title="Mostrar o menu lateral"
        className="w-9 h-9 rounded-full flex items-center justify-center text-fg-subtle hover:text-fg hover:bg-fg/[0.06] transition-colors"
      >
        <PanelLeftOpen size={16} strokeWidth={1.6} />
      </button>
      <span aria-hidden="true" className="w-px h-5 bg-line mx-1" />

      {NAV_ITEMS.map(({ href, name, icon: Icone }, ordem) => {
        const ativo = pathname === href;
        const acende = comBolinhas
          ? { initial: { opacity: 0, scale: 0.3 }, animate: { opacity: 1, scale: 1 }, transition: { delay: chegadaDaBolinha(ordem), type: 'spring' as const, stiffness: 420, damping: 22 } }
          : {};
        return (
          <Link
            key={href}
            to={href}
            data-nav-topo-href={href}
            aria-current={ativo ? 'page' : undefined}
            title={name}
            className={`relative h-9 px-3 rounded-full inline-flex items-center gap-2 text-[13px] whitespace-nowrap transition-colors ${
              ativo ? 'text-surface' : 'text-fg-muted hover:text-fg hover:bg-fg/[0.06]'
            }`}
          >
            {ativo && (
              <motion.span layoutId="nav-topo-ativo" className="absolute inset-0 rounded-full bg-fg" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />
            )}
            <motion.span {...acende} className="relative flex items-center gap-2">
              <Icone size={15} strokeWidth={1.7} />
              {/* Texto só em tela larga; abaixo disso, só os ícones */}
              <span className="hidden 2xl:inline">{rotulo(name)}</span>
              {ativo && <span className="2xl:hidden">{rotulo(name)}</span>}
            </motion.span>
          </Link>
        );
      })}

      <span aria-hidden="true" className="w-px h-5 bg-line mx-1" />
      <button
        type="button"
        onClick={aoBuscar}
        aria-label="Buscar (Ctrl+K)"
        title="Buscar (Ctrl+K)"
        className="w-9 h-9 rounded-full flex items-center justify-center text-fg-subtle hover:text-fg hover:bg-fg/[0.06] transition-colors"
      >
        <Search size={16} strokeWidth={1.6} />
      </button>
    </motion.nav>
  );
}
