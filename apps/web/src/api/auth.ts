import { api } from './client';
import type { Sessao } from './types';

export type PlanoId = 'SEED' | 'SPROUT' | 'TREE';

export interface DadosCadastro {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  plan: PlanoId;
  acceptTerms: boolean;
}

const post = <T = { message: string }>(path: string, body?: unknown) => api<T>(`/auth${path}`, { method: 'POST', body });

export const entrar = (email: string, password: string) => post<Sessao>('/login', { email, password });
export const cadastrar = (dados: DadosCadastro) => post('/register', dados);
export const confirmarEmail = (email: string, code: string, password: string) => post<Sessao>('/verify-email', { email, code, password });
export const reenviarCodigo = (email: string) => post('/resend-code', { email });
export const destravarLogin = (email: string, code: string) => post('/unlock', { email, code });
export const reenviarDestrave = (email: string) => post('/resend-unlock', { email });
export const pedirNovaSenha = (email: string) => post('/forgot-password', { email });
export const redefinirSenha = (email: string, code: string, password: string) => post('/reset-password', { email, code, password });
export const excluirConta = (password: string) => api<void>('/users/me', { method: 'DELETE', body: { password } });
export const sair = () => post<void>('/logout');
