import { createContext, useContext } from 'react';
import type { Account } from '@/api/types';

export interface Visao {
  contas: Account[];
  ids: string[];
  nomes: ReadonlySet<string> | null;
  escopo: string | undefined;
  alternar: (id: string) => void;
  verTudo: () => void;
}

export const SEM_FILTRO: Visao = { contas: [], ids: [], nomes: null, escopo: undefined, alternar: () => undefined, verTudo: () => undefined };

export const VisaoContext = createContext<Visao>(SEM_FILTRO);

export const useVisao = () => useContext(VisaoContext);
