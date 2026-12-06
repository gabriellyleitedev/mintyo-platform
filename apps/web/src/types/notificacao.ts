export const MODULOS_NOTIFICACAO = ['geral', 'lancamentos', 'saldo', 'dre'] as const;
export type ModuloNotificacao = (typeof MODULOS_NOTIFICACAO)[number];

export const TIPOS_NOTIFICACAO = ['sucesso', 'erro', 'aviso', 'info', 'warning'] as const;
export type TipoNotificacao = (typeof TIPOS_NOTIFICACAO)[number];

export interface Notificacao {
  id: string | number;
  titulo: string;
  mensagem: string;
  tipo: TipoNotificacao;
  lida: boolean;
  data: string;
}

export interface NovaNotificacao {
  id?: string | number;
  modulo?: ModuloNotificacao;
  titulo: string;
  mensagem: string;
  tipo?: TipoNotificacao;
  data?: string;
}

export type NotificacoesPorModulo = Record<ModuloNotificacao, Notificacao[]>;
