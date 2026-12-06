import { useOutletContext } from 'react-router-dom';

export interface ContextoLayout {
  abrirBusca: () => void;
  modoFoco: boolean;
  setModoFoco: (ativo: boolean) => void;
  bolinhasVoando: boolean;
}

export const useLayout = () => useOutletContext<ContextoLayout>();

export const useLayoutOpcional = () => useOutletContext<ContextoLayout | undefined>();
