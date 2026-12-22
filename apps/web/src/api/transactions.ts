import { dataISOParaBR } from '@/domain/datas';
import { reaisParaCentavos } from '@/domain/dinheiro';
import { CONTA_ESPECIE, statusDoTipo, type Lancamento, type MetodoPagamento, type TipoLancamento } from '@/types/lancamento';
import { ensureAccount, ensureCategory, ensureContact } from './catalog';
import { api } from './client';
import type { PaymentMethod, Transaction, TransactionInput, TransactionPage, TransactionType } from './types';

const TIPO: Record<TransactionType, TipoLancamento> = { INCOME: 'Entrada', EXPENSE: 'Saída', INVESTMENT: 'Investimento' };
const TYPE: Record<TipoLancamento, TransactionType> = { Entrada: 'INCOME', Saída: 'EXPENSE', Investimento: 'INVESTMENT' };
const METODO: Record<PaymentMethod, MetodoPagamento> = { PIX: 'Pix', DEBIT: 'Débito', CREDIT: 'Crédito', CASH: 'Dinheiro' };
const METHOD: Record<MetodoPagamento, PaymentMethod> = { Pix: 'PIX', Débito: 'DEBIT', Crédito: 'CREDIT', Dinheiro: 'CASH' };

export function toLancamento(t: Transaction): Lancamento {
  const tipo = TIPO[t.type];
  return {
    id: t.id,
    tipo,
    data: t.date,
    dataDisplay: dataISOParaBR(t.date),
    categoria: t.category.name,
    valor: t.amountCents / 100,
    status: statusDoTipo(tipo, t.status === 'COMPLETED'),
    metodo: METODO[t.paymentMethod],
    conta: t.account.name,
    outroBanco: '',
    contato: t.contact?.name ?? '',
    descricao: t.description ?? '',
    ...(t.transfer && { transferencia: true }),
    ...(t.origin === 'ASSISTANT' && { origem: 'assistente' as const }),
  };
}

// A origem só vai na criação: depois ela não muda
const origemDe = (l: Lancamento) => (l.origem === 'assistente' ? { origin: 'ASSISTANT' as const } : {});

const isRealizado = (l: Lancamento) => l.status === 'Pago' || l.status === 'Executado';

async function toInput(l: Lancamento): Promise<TransactionInput> {
  const especie = l.metodo === 'Dinheiro';
  const contato = l.contato?.trim();
  const [account, category, contact] = await Promise.all([
    ensureAccount(especie ? CONTA_ESPECIE : l.conta, especie ? 'CASH' : 'BANK'),
    ensureCategory(TYPE[l.tipo], l.categoria),
    contato ? ensureContact(contato) : null,
  ]);
  return {
    type: TYPE[l.tipo],
    status: isRealizado(l) ? 'COMPLETED' : 'PENDING',
    amountCents: reaisParaCentavos(l.valor),
    date: l.data,
    paymentMethod: METHOD[l.metodo],
    accountId: account.id,
    categoryId: category.id,
    ...(l.contato !== undefined && { contactId: contact?.id ?? null }),
    ...(l.descricao !== undefined && { description: l.descricao.trim() }),
  };
}

const PAGE_SIZE = 500;

export async function fetchAllTransactions(signal?: AbortSignal): Promise<Transaction[]> {
  const page = (n: number) => api<TransactionPage>('/transactions', { query: { page: n, pageSize: PAGE_SIZE }, signal });
  const first = await page(1);
  const pages = Math.ceil(first.total / PAGE_SIZE);
  const rest = await Promise.all(Array.from({ length: Math.max(pages - 1, 0) }, (_, i) => page(i + 2)));
  return [first, ...rest].flatMap((p) => p.items);
}

export async function createTransaction(l: Lancamento): Promise<Transaction> {
  return api<Transaction>('/transactions', { method: 'POST', body: { id: l.id, ...(await toInput(l)), ...origemDe(l) } });
}

export async function updateTransaction(l: Lancamento): Promise<Transaction> {
  return api<Transaction>(`/transactions/${l.id}`, { method: 'PATCH', body: await toInput(l) });
}

export function replaceTransactions(lista: readonly Lancamento[]) {
  const items = lista.map((l) => {
    const especie = l.metodo === 'Dinheiro';
    return {
      id: l.id,
      type: TYPE[l.tipo],
      status: isRealizado(l) ? 'COMPLETED' : 'PENDING',
      amountCents: reaisParaCentavos(l.valor),
      date: l.data,
      paymentMethod: METHOD[l.metodo],
      accountName: especie ? CONTA_ESPECIE : l.conta,
      accountKind: especie ? 'CASH' : 'BANK',
      categoryName: l.categoria,
      ...(l.contato?.trim() && { contactName: l.contato.trim() }),
      ...(l.descricao?.trim() && { description: l.descricao.trim() }),
      ...origemDe(l),
    };
  });
  return api<{ total: number }>('/transactions', { method: 'PUT', body: { items } });
}

export const deleteTransaction = (id: string) => api<void>(`/transactions/${id}`, { method: 'DELETE' });

export const restoreTransaction = (id: string) => api<Transaction>(`/transactions/${id}/restore`, { method: 'POST' });

export interface Renomeacao {
  tipo: TipoLancamento;
  de: string;
  para: string;
  ids?: readonly string[];
}

export const renameCategory = ({ tipo, de, para, ids }: Renomeacao) =>
  api<{ ids: string[] }>('/categories/rename', { method: 'POST', body: { type: TYPE[tipo], from: de, to: para, ...(ids && { ids }) } });

export const deleteAllTransactions = (semVolta: boolean) => api<{ ids: string[] }>('/transactions', { method: 'DELETE', ...(semVolta && { query: { permanent: 'true' } }) });

export const restoreTransactions = (ids: readonly string[]) => api<{ total: number }>('/transactions/restore', { method: 'POST', body: { ids } });
