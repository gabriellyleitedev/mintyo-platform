import { useQuery } from '@tanstack/react-query';
import { api } from './client';

export type Porte = 'MEI' | 'ME' | 'EPP' | 'OTHER';
export type Publico = 'PEOPLE' | 'COMPANIES' | 'BOTH';
export type Uso = 'BUSINESS' | 'PERSONAL';

export interface Negocio {
  businessType: string | null;
  city: string | null;
  businessSize: Porte | null;
  audience: Publico | null;
  usage: Uso;
}

export const negocioKey = ['negocio'] as const;

export const buscarNegocio = () => api<Negocio>('/users/me/business');

/** Dinheiro pessoal (CPF): esconde o que é só de empresa, como cobrar, clientes e fornecedores */
export const useNegocio = () => useQuery({ queryKey: negocioKey, queryFn: buscarNegocio, staleTime: 5 * 60_000 });

export function usePessoal(): boolean {
  return useNegocio().data?.usage === 'PERSONAL';
}

export const salvarNegocio = (body: Partial<{ [K in keyof Negocio]: Negocio[K] | '' }>) => api<Negocio>('/users/me/business', { method: 'PUT', body });
