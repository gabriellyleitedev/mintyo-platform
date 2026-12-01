import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  createTransaction,
  deleteTransaction,
  fetchAllTransactions,
  replaceTransactions,
  restoreTransaction,
  toLancamento,
  updateTransaction,
} from '@/api/transactions';
import { catalogKeys } from '@/api/catalog';
import { dashboardKey, lancamentosKey } from '@/api/keys';
import type { Lancamento } from '@/types/lancamento';

interface LancamentosContextValue {
  lancamentos: Lancamento[];
  carregando: boolean;
  erro: Error | null;
  recarregar: () => void;
  adicionarLancamento: (novo: Lancamento) => void;
  /** Substitui o lançamento de mesmo id (edição, "marcar como pago") */
  atualizarLancamento: (alterado: Lancamento) => void;
  removerLancamento: (id: Lancamento['id']) => void;
  /** Desfaz uma exclusão */
  restaurarLancamento: (item: Lancamento) => void;
  /** Troca a lista inteira (renomear categoria, apagar todos, restaurar cópia). Diz se a API confirmou */
  substituirLancamentos: (lista: Lancamento[]) => Promise<boolean>;
}

const LancamentosContext = createContext<LancamentosContextValue | null>(null);

const mutationKey = ['transactions', 'write'] as const;

// A tela muda na hora (otimista); se a API recusar, volta ao que era e avisa.
function useEscritaOtimista<T>(
  queryClient: QueryClient,
  enviar: (valor: T) => Promise<unknown>,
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
      // Só recarrega quando a fila esvazia, para não atropelar o que ainda está indo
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

// Fonte única dos lançamentos do app, vindos da API.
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

  const { mutate: mutarCriar } = criar;
  const { mutate: mutarAtualizar } = atualizar;
  const { mutate: mutarRemover } = remover;
  const { mutate: mutarRestaurar } = restaurar;
  const { mutateAsync: mutarSubstituir } = substituir;
  const { refetch } = consulta;

  const adicionarLancamento = useCallback((novo: Lancamento) => mutarCriar(novo), [mutarCriar]);
  const atualizarLancamento = useCallback((alterado: Lancamento) => mutarAtualizar(alterado), [mutarAtualizar]);
  const removerLancamento = useCallback((id: string) => mutarRemover(id), [mutarRemover]);
  const restaurarLancamento = useCallback((item: Lancamento) => mutarRestaurar(item), [mutarRestaurar]);
  const recarregar = useCallback(() => void refetch(), [refetch]);
  // O erro já vira aviso no onError; aqui só diz se deu certo
  const substituirLancamentos = useCallback(
    (lista: Lancamento[]) => mutarSubstituir(lista).then(() => true, () => false),
    [mutarSubstituir],
  );

  const value = useMemo(
    () => ({
      lancamentos: consulta.data ?? [],
      carregando: consulta.isPending,
      erro: consulta.error,
      recarregar,
      adicionarLancamento,
      atualizarLancamento,
      removerLancamento,
      restaurarLancamento,
      substituirLancamentos,
    }),
    [consulta.data, consulta.isPending, consulta.error, recarregar, adicionarLancamento, atualizarLancamento, removerLancamento, restaurarLancamento, substituirLancamentos],
  );

  return <LancamentosContext.Provider value={value}>{children}</LancamentosContext.Provider>;
}

export const useLancamentos = (): LancamentosContextValue => {
  const contexto = useContext(LancamentosContext);
  if (!contexto) throw new Error('useLancamentos precisa estar dentro de <LancamentosProvider>');
  return contexto;
};
