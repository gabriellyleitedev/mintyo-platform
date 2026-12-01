import { billsBoard, type BillEntry, type BillsBoard } from '../../../../api/src/domain/bills';
import { reaisParaCentavos } from '@/domain/dinheiro';
import type { Lancamento } from '@/types/lancamento';

/** Lançamento no formato das regras da tela Contas (as mesmas da API) */
export interface Conta extends BillEntry {
  lancamento: Lancamento;
}

const TIPO = { Entrada: 'INCOME', Saída: 'EXPENSE', Investimento: 'INVESTMENT' } as const;

export function paraConta(l: Lancamento): Conta {
  return {
    id: l.id,
    type: TIPO[l.tipo],
    status: l.status === 'Pago' || l.status === 'Executado' ? 'COMPLETED' : 'PENDING',
    amountCents: reaisParaCentavos(l.valor),
    date: l.data,
    contact: l.contato,
    lancamento: l,
  };
}

export const quadroDeContas = (lancamentos: readonly Lancamento[], hoje: string): BillsBoard<Conta> => billsBoard(lancamentos.map(paraConta), hoje);
