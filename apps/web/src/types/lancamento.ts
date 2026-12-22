
export const TIPOS_LANCAMENTO = ['Entrada', 'Saída', 'Investimento'] as const;
export type TipoLancamento = (typeof TIPOS_LANCAMENTO)[number];

export const STATUS_PAGAMENTO = ['Pago', 'Pendente'] as const;
export const STATUS_INVESTIMENTO = ['Executado', 'Agendado'] as const;
export type StatusLancamento =
  | (typeof STATUS_PAGAMENTO)[number]
  | (typeof STATUS_INVESTIMENTO)[number];

export const METODOS_PAGAMENTO = ['Pix', 'Débito', 'Crédito', 'Dinheiro'] as const;
export type MetodoPagamento = (typeof METODOS_PAGAMENTO)[number];

export interface Lancamento {
  /** UUID v7 da API (segue a ordem de cadastro quando comparado como texto) */
  id: string;
  tipo: TipoLancamento;
  data: string;
  dataDisplay: string;
  categoria: string;
  valor: number;
  status: StatusLancamento;
  metodo: MetodoPagamento;
  conta: string;
  outroBanco: string;
  contato?: string;
  descricao?: string;
  /** Lançado pela IA, depois do "Confirmar" (aparece na Central da IA) */
  origem?: 'assistente';
  transferencia?: boolean;
}

export const BANCOS_SUGERIDOS = ['Nubank PJ', 'Itaú', 'Banco Inter', 'Bradesco', 'C6 Bank', 'Santander'] as const;

export const CONTA_ESPECIE = 'Espécie';

export function statusDoTipo(tipo: TipoLancamento, realizado: boolean): StatusLancamento {
  if (tipo === 'Investimento') return realizado ? 'Executado' : 'Agendado';
  return realizado ? 'Pago' : 'Pendente';
}
