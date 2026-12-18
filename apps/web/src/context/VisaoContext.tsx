import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useAccounts } from '@/api/catalog';
import { STORAGE_KEYS, lerStorage, salvarStorage } from '@/utils/storage';
import { VisaoContext, type Visao } from './visao';

const lerIds = (dados: unknown): string[] => (Array.isArray(dados) ? dados.filter((d): d is string => typeof d === 'string') : []);

export function VisaoProvider({ children }: { children: ReactNode }) {
  const { data: contas = [] } = useAccounts();
  const [salvos, setSalvos] = useState(() => lerStorage(STORAGE_KEYS.visao, [], lerIds));

  const guardar = useCallback((ids: string[]) => {
    setSalvos(ids);
    salvarStorage(STORAGE_KEYS.visao, ids);
  }, []);

  const value = useMemo((): Visao => {
    const ids = salvos.filter((id) => contas.some((c) => c.id === id));
    const nomes = ids.length ? new Set(contas.filter((c) => ids.includes(c.id)).map((c) => c.name)) : null;
    return {
      contas,
      ids,
      nomes,
      escopo: ids.length ? ids.join(',') : undefined,
      alternar: (id) => guardar(ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]),
      verTudo: () => guardar([]),
    };
  }, [contas, salvos, guardar]);

  return <VisaoContext.Provider value={value}>{children}</VisaoContext.Provider>;
}
