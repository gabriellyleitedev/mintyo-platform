import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { Account, AccountKind, Category, Contact, TransactionType } from './types';

export const catalogKeys = {
  accounts: ['accounts'] as const,
  categories: ['categories'] as const,
  contacts: ['contacts'] as const,
};

export const useAccounts = () =>
  useQuery({ queryKey: catalogKeys.accounts, queryFn: ({ signal }) => api<Account[]>('/accounts', { signal }) });

export const useCategories = () =>
  useQuery({ queryKey: catalogKeys.categories, queryFn: ({ signal }) => api<Category[]>('/categories', { signal }) });

export const useContacts = () =>
  useQuery({ queryKey: catalogKeys.contacts, queryFn: ({ signal }) => api<Contact[]>('/contacts', { signal }) });

// A API devolve o cadastro que já existe com esse nome, ou cria um novo.
export const ensureAccount = (name: string, kind?: AccountKind) =>
  api<Account>('/accounts', { method: 'POST', body: { name, kind } });

export const ensureCategory = (type: TransactionType, name: string) =>
  api<Category>('/categories', { method: 'POST', body: { type, name } });

export const ensureContact = (name: string) => api<Contact>('/contacts', { method: 'POST', body: { name } });

export function useEnsureCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ type, name }: { type: TransactionType; name: string }) => ensureCategory(type, name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: catalogKeys.categories }),
  });
}
