// Modelo dos lançamentos financeiros

export const TIPOS_LANCAMENTO = ['Entrada', 'Saída', 'Investimento'] as const;
export type TipoLancamento = (typeof TIPOS_LANCAMENTO)[number];

// Entrada/Saída usam Pago/Pendente; Investimento usa Executado/Agendado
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
  /** Data no formato ISO (AAAA-MM-DD) */
  data: string;
  /** Data como digitada no formulário (DD/MM/AAAA) */
  dataDisplay: string;
  categoria: string;
  valor: number;
  status: StatusLancamento;
  metodo: MetodoPagamento;
  /** Banco escolhido, o nome digitado em "Outro" ou "Espécie" */
  conta: string;
  /** Texto digitado quando o banco é "Outro" (guardado junto pelo formulário) */
  outroBanco: string;
  /** Cliente (entrada) ou fornecedor (saída). Vazio tira; undefined não mexe */
  contato?: string;
  /** Texto livre ("Pedido 12"). Vazio apaga; undefined não mexe */
  descricao?: string;
  /** Lançado pela IA, depois do "Confirmar" (aparece na Central da IA) */
  origem?: 'assistente';
}

/** Bancos sugeridos no formulário ("Outro" permite digitar qualquer um) */
export const BANCOS_SUGERIDOS = ['Nubank PJ', 'Itaú', 'Banco Inter', 'Bradesco', 'C6 Bank', 'Santander'] as const;

/** Conta usada quando o pagamento é em dinheiro */
export const CONTA_ESPECIE = 'Espécie';

/** Status "já aconteceu" e "ainda vai acontecer" de cada tipo */
export function statusDoTipo(tipo: TipoLancamento, realizado: boolean): StatusLancamento {
  if (tipo === 'Investimento') return realizado ? 'Executado' : 'Agendado';
  return realizado ? 'Pago' : 'Pendente';
}
