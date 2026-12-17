import { api } from './client';

export type Porte = 'MEI' | 'ME' | 'EPP' | 'OTHER';
export type Publico = 'PEOPLE' | 'COMPANIES' | 'BOTH';

export interface Negocio {
  businessType: string | null;
  city: string | null;
  businessSize: Porte | null;
  audience: Publico | null;
}

export const negocioKey = ['negocio'] as const;

export const buscarNegocio = () => api<Negocio>('/users/me/business');

export const salvarNegocio = (body: Partial<{ [K in keyof Negocio]: Negocio[K] | '' }>) => api<Negocio>('/users/me/business', { method: 'PUT', body });
