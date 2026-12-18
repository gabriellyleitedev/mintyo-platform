import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  createTransaction,
  deleteTransaction,
  fetchAllTransactions,
  replaceTransactions,
  deleteAllTransactions,
  renameCategory,
  restoreTransactions,
  type Renomeacao,
  restoreTransaction,
  toLancamento,
  updateTransaction,
} from '@/api/transactions';
import { catalogKeys } from '@/api/catalog';
import { dashboardKey, lancamentosKey } from '@/api/keys';
import { renomearCategoria as renomearNaLista } from '@/domain/dados';
import type { Lancamento } from '@/types/lancamento';
import { useVisao } from '@/context/visao';

interface LancamentosContextValue {
  lancamentos: Lancamento[];
  carregando: boolean;
  erro: Error | null;
  recarregar: () => void;
  adicionarLancamento: (novo: Lancamento) => void;
  atualizarLancamento: (alterado: Lancamento) => void;
  removerLancamento: (id: Lancamento['id']) => void;
  restaurarLancamento: (item: Lancamento) => void;
  /** Troca a lista inteira: só para restaurar uma cópia */
  substituirLancamentos: (lista: Lancamento[]) => Promise<boolean>;
  /** Devolve os ids que mudaram, ou null se falhou */
  renomearCategoria: (renomeacao: Renomeacao) => Promise<string[] | null>;
  apagarTodos: (semVolta: boolean) => Promise<string[] | null>;
  restaurarVarios: (ids: readonly string[]) => void;
}

const LancamentosContext = createContext<LancamentosContextValue | null>(null);

const mutationKey = ['transactions', 'write'] as const;

function useEscritaOtimista<T, R = unknown>(
  queryClient: QueryClient,
  enviar: (valor: T) => Promise<R>,
  aplicar: (lista: Lancamento[], valor: T) => Lancamento[],
  falha: string,
) {
  return useMutation({
    mutationKey,
    // Mesma fila para todas as escritas: editar logo após criar só sai depois da criação
    scope: { id: 'lancamentos' },
    mutationFn: enviar,
    onMutate: async (valor) => {
      await queryClient.cancelQueries({ queryKey: lancamentosKey });
      const antes = queryClient.getQueryData<Lancamento[]>(lancamentosKey);
      queryClient.setQueryData<Lancamento[]>(lancamentosKey, (lista = []) => aplicar(lista, valor));
      return { antes };
    },
    onError: (erro, _valor, contexto) => {
      if (contexto?.antes) queryClient.setQueryData(lancamentosKey, contexto.antes);
      toast.error(`${falha}: ${erro.message}`);
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey }) > 1) return;
      void queryClient.invalidateQueries({ queryKey: lancamentosKey });
      void queryClient.invalidateQueries({ queryKey: dashboardKey });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.accounts });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.categories });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.contacts });
    },
  });
}

const trocar = (lista: Lancamento[], item: Lancamento) => lista.map((l) => (l.id === item.id ? item : l));

export function LancamentosProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const consulta = useQuery({
    queryKey: lancamentosKey,
    queryFn: async ({ signal }) => (await fetchAllTransactions(signal)).map(toLancamento),
  });

  const criar = useEscritaOtimista(queryClient, createTransaction, (lista, novo: Lancamento) => [novo, ...lista], 'Não foi possível salvar');
  const atualizar = useEscritaOtimista(queryClient, updateTransaction, trocar, 'Não foi possível salvar a alteração');
  const remover = useEscritaOtimista(queryClient, deleteTransaction, (lista, id: string) => lista.filter((l) => l.id !== id), 'Não foi possível excluir');
  const restaurar = useEscritaOtimista(
    queryClient,
    (item: Lancamento) => restoreTransaction(item.id),
    (lista, item) => [item, ...lista.filter((l) => l.id !== item.id)],
    'Não foi possível desfazer',
  );

  const substituir = useEscritaOtimista(queryClient, replaceTransactions, (_lista, nova: readonly Lancamento[]) => [...nova], 'Não foi possível salvar');

  const renomear = useEscritaOtimista(
    queryClient,
    renameCategory,
    (lista, { tipo, de, para, ids }: Renomeacao) => {
      const renomeada = renomearNaLista(lista, tipo, de, para);
      return ids ? lista.map((l, i) => (ids.includes(l.id) ? renomeada[i] : l)) : renomeada;
    },
    'Não foi possível renomear',
  );
  const apagar = useEscritaOtimista(queryClient, deleteAllTransactions, () => [], 'Não foi possível apagar');
  const voltar = useEscritaOtimista(queryClient, restoreTransactions, (lista) => lista, 'Não foi possível desfazer');

  const { mutate: mutarCriar } = criar;
  const { mutateAsync: mutarRenomear } = renomear;
  const { mutateAsync: mutarApagar } = apagar;
  const { mutate: mutarVoltar } = voltar;
  const { mutate: mutarAtualizar } = atualizar;
  const { mutate: mutarRemover } = remover;
  const { mutate: mutarRestaurar } = restaurar;
  const { mutateAsync: mutarSubstituir } = substituir;
  const { refetch } = consulta;
  const { nomes } = useVisao();
  const visiveis = useMemo(() => {
    const todos = consulta.data ?? [];
    return nomes ? todos.filter((l) => nomes.has(l.conta)) : todos;
  }, [consulta.data, nomes]);

  const adicionarLancamento = useCallback((novo: Lancamento) => mutarCriar(novo), [mutarCriar]);
  const atualizarLancamento = useCallback((alterado: Lancamento) => mutarAtualizar(alterado), [mutarAtualizar]);
  const removerLancamento = useCallback((id: string) => mutarRemover(id), [mutarRemover]);
  const restaurarLancamento = useCallback((item: Lancamento) => mutarRestaurar(item), [mutarRestaurar]);
  const recarregar = useCallback(() => void refetch(), [refetch]);
  const substituirLancamentos = useCallback(
    (lista: Lancamento[]) => mutarSubstituir(lista).then(() => true, () => false),
    [mutarSubstituir],
  );

  const renomearCategoria = useCallback((r: Renomeacao) => mutarRenomear(r).then(({ ids }) => ids, () => null), [mutarRenomear]);
  const apagarTodos = useCallback((semVolta: boolean) => mutarApagar(semVolta).then(({ ids }) => ids, () => null), [mutarApagar]);
  const restaurarVarios = useCallback((ids: readonly string[]) => mutarVoltar(ids), [mutarVoltar]);

  const value = useMemo(
    () => ({
      lancamentos: visiveis,
      carregando: consulta.isPending,
      erro: consulta.error,
      recarregar,
      adicionarLancamento,
      atualizarLancamento,
      removerLancamento,
      restaurarLancamento,
      substituirLancamentos,
      renomearCategoria,
      apagarTodos,
      restaurarVarios,
    }),
    [visiveis, consulta.isPending, consulta.error, recarregar, adicionarLancamento, atualizarLancamento, removerLancamento, restaurarLancamento, substituirLancamentos, renomearCategoria, apagarTodos, restaurarVarios],
  );

  return <LancamentosContext.Provider value={value}>{children}</LancamentosContext.Provider>;
}

export const useLancamentos = (): LancamentosContextValue => {
  const contexto = useContext(LancamentosContext);
  if (!contexto) throw new Error('useLancamentos precisa estar dentro de <LancamentosProvider>');
  return contexto;
};
