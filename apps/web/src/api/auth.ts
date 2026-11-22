import { api } from './client';
import type { Sessao } from './types';

export interface DadosCadastro {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  acceptTerms: boolean;
}

const post = <T = { message: string }>(path: string, body?: unknown) => api<T>(`/auth${path}`, { method: 'POST', body });

export const entrar = (email: string, password: string) => post<Sessao>('/login', { email, password });
export const cadastrar = (dados: DadosCadastro) => post('/register', dados);
export const confirmarEmail = (email: string, code: string) => post<Sessao>('/verify-email', { email, code });
export const reenviarCodigo = (email: string) => post('/resend-code', { email });
export const destravarLogin = (email: string, code: string) => post('/unlock', { email, code });
export const sair = () => post<void>('/logout');
