import { useOutletContext } from 'react-router-dom';

// Ações que o Layout oferece às páginas (via <Outlet context>).
export interface ContextoLayout {
  /** Abre a busca global (a mesma do Ctrl+K) */
  abrirBusca: () => void;
  /**
   * Modo foco (computador): a sidebar sai de cena e o menu vira uma pílula no cabeçalho,
   * para a tela usar a largura toda (ex.: aba Calendário do Resultado).
   */
  modoFoco: boolean;
  setModoFoco: (ativo: boolean) => void;
  /** As bolinhas do menu estão voando para a pílula (ela espera para acender os ícones) */
  bolinhasVoando: boolean;
}

export const useLayout = () => useOutletContext<ContextoLayout>();

/** Mesma coisa, mas sem quebrar fora do Layout (devolve undefined) */
export const useLayoutOpcional = () => useOutletContext<ContextoLayout | undefined>();
