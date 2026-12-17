import { describe, expect, it } from 'vitest';
import { ApiError } from '@/api/client';
import type { Account, Category, Overview, Transaction, TransactionPage } from '@/api/types';
import { criarServidorDemo } from './servidor';

const HOJE = '2026-11-23';
const total = (api: ReturnType<typeof criarServidorDemo>) => api<TransactionPage>('/transactions').total;

describe('servidor da demonstração', () => {
  it.each(['2026-11-23', '2027-01-01', '2028-02-29', '2026-03-31'])('em %s tem saldo, pendências e nada inválido', (hoje) => {
    const api = criarServidorDemo(hoje);
    const o = api<Overview>('/dashboard/overview', { query: { date: hoje } });
    expect(o.balance).toBeGreaterThan(0);
    expect(o.balanceSeries).toHaveLength(30);
    expect(o.pending.overdue.items.length).toBeGreaterThan(0);
    expect(o.pending.dueToday.items.length).toBeGreaterThan(0);
  });

  it('cria, edita, apaga e desfaz', () => {
    const api = criarServidorDemo(HOJE);
    const antes = total(api);
    const conta = api<Account>('/accounts', { method: 'POST', body: { name: 'nubank pj' } });
    expect(conta.name).toBe('Nubank PJ');
    const categoria = api<Category>('/categories', { method: 'POST', body: { type: 'INCOME', name: 'Curso' } });
    const dados = { type: 'INCOME', status: 'COMPLETED', amountCents: 5000, date: HOJE, paymentMethod: 'PIX', accountId: conta.id, categoryId: categoria.id };
    const saldo = () => api<Overview>('/dashboard/overview', { query: { date: HOJE } }).balance;
    const saldoAntes = saldo();

    api('/transactions', { method: 'POST', body: { id: 'a1', ...dados } });
    expect(saldo()).toBe(saldoAntes + 5000);
    expect(api<Transaction>('/transactions/a1', { method: 'PATCH', body: { ...dados, amountCents: 7000 } }).amountCents).toBe(7000);
    api('/transactions/a1', { method: 'DELETE' });
    expect(total(api)).toBe(antes);
    api('/transactions/a1/restore', { method: 'POST' });
    expect(saldo()).toBe(saldoAntes + 7000);
  });

  it('renomeia a categoria, apaga todos e desfaz, como a API', () => {
    const api = criarServidorDemo(HOJE);
    const antes = total(api);
    const { ids: mudaram } = api<{ ids: string[] }>('/categories/rename', { method: 'POST', body: { type: 'EXPENSE', from: 'Aluguel', to: 'Sede' } });
    expect(mudaram.length).toBeGreaterThan(0);
    expect(api<Category[]>('/categories').some((c) => c.name === 'Sede')).toBe(true);

    const { ids } = api<{ ids: string[] }>('/transactions', { method: 'DELETE' });
    expect(total(api)).toBe(0);
    api('/transactions/restore', { method: 'POST', body: { ids } });
    expect(total(api)).toBe(antes);

    api('/transactions', { method: 'DELETE', query: { permanent: 'true' } });
    expect(api<Category[]>('/categories')).toEqual([]);
  });

  it('importa o extrato uma vez só', () => {
    const api = criarServidorDemo(HOJE);
    const antes = total(api);
    const { id: accountId } = api<Account>('/accounts', { method: 'POST', body: { name: 'Itaú' } });
    const file = btoa(`<OFX><STMTTRN><DTPOSTED>${HOJE.replaceAll('-', '')}<TRNAMT>-12.34<MEMO>Tarifa</STMTTRN></OFX>`);
    const envio = { accountId, file, fileHash: 'x', skip: [], include: [] };

    expect(api<{ imported: number }>('/imports/ofx', { method: 'POST', body: envio })).toEqual({ imported: 1 });
    expect(api<{ imported: number }>('/imports/ofx', { method: 'POST', body: envio })).toEqual({ imported: 0 });
    expect(total(api)).toBe(antes + 1);
  });

  it('apagar todos esvazia bancos e categorias; outra demonstração começa cheia', () => {
    const api = criarServidorDemo(HOJE);
    api('/transactions', { method: 'PUT', body: { items: [] } });
    expect(total(api)).toBe(0);
    expect(api<Category[]>('/categories')).toEqual([]);
    expect(total(criarServidorDemo(HOJE))).toBeGreaterThan(50);
  });

  it('rota ou lançamento que não existe vira 404', () => {
    const api = criarServidorDemo(HOJE);
    expect(() => api('/users/me')).toThrow(ApiError);
    expect(() => api('/transactions/x', { method: 'DELETE' })).toThrow('Lançamento não encontrado');
  });
});
