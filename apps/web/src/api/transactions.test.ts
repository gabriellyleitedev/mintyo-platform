import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTransaction, fetchAllTransactions, replaceTransactions, toLancamento, updateTransaction } from './transactions';
import type { Transaction } from './types';

const transacao = (parcial: Partial<Transaction> = {}): Transaction => ({
  id: '0193a5b0-0000-7000-8000-000000000123',
  type: 'EXPENSE',
  status: 'COMPLETED',
  amountCents: 150050,
  date: '2026-11-21',
  paymentMethod: 'PIX',
  description: null,
  origin: 'MANUAL',
  account: { id: 'conta-1', name: 'Nubank PJ' },
  category: { id: 'cat-1', name: 'Aluguel' },
  createdAt: '2026-11-21T12:00:00Z',
  updatedAt: '2026-11-21T12:00:00Z',
  ...parcial,
});

const json = (corpo: unknown) => new Response(JSON.stringify(corpo), { status: 200, headers: { 'Content-Type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('toLancamento', () => {
  it('converte para o modelo das telas', () => {
    expect(toLancamento(transacao())).toEqual({
      id: '0193a5b0-0000-7000-8000-000000000123',
      tipo: 'Saída',
      data: '2026-11-21',
      dataDisplay: '21/11/2026',
      categoria: 'Aluguel',
      valor: 1500.5,
      status: 'Pago',
      metodo: 'Pix',
      conta: 'Nubank PJ',
      outroBanco: '',
    });
  });

  it.each([
    ['INCOME', 'COMPLETED', 'Entrada', 'Pago'],
    ['INCOME', 'PENDING', 'Entrada', 'Pendente'],
    ['INVESTMENT', 'COMPLETED', 'Investimento', 'Executado'],
    ['INVESTMENT', 'PENDING', 'Investimento', 'Agendado'],
  ] as const)('%s + %s vira %s / %s', (type, status, tipo, situacao) => {
    expect(toLancamento(transacao({ type, status }))).toMatchObject({ tipo, status: situacao });
  });

  it('o que a IA lançou vem marcado', () => {
    expect(toLancamento(transacao({ origin: 'ASSISTANT' })).origem).toBe('assistente');
  });
});

describe('createTransaction', () => {
  it('garante banco e categoria pelo nome e envia em centavos com o id do app', async () => {
    const fetchFalso = vi.fn((url: string, opcoes: RequestInit) => {
      if (url.endsWith('/accounts')) return Promise.resolve(json({ id: 'conta-esp', name: 'Espécie', kind: 'CASH' }));
      if (url.endsWith('/categories')) return Promise.resolve(json({ id: 'cat-9', type: 'INVESTMENT', name: 'CDB' }));
      return Promise.resolve(json({ ...transacao(), body: opcoes.body }));
    });
    vi.stubGlobal('fetch', fetchFalso);

    await createTransaction({
      id: 'id-do-app', tipo: 'Investimento', data: '2026-11-21', dataDisplay: '21/11/2026', categoria: 'CDB',
      valor: 0.29, status: 'Agendado', metodo: 'Dinheiro', conta: 'Qualquer', outroBanco: '',
    });

    const corpo = (url: string) => JSON.parse(fetchFalso.mock.calls.find(([u]) => u.endsWith(url))![1].body as string) as unknown;
    expect(corpo('/accounts')).toEqual({ name: 'Espécie', kind: 'CASH' });
    expect(corpo('/categories')).toEqual({ type: 'INVESTMENT', name: 'CDB' });
    expect(corpo('/transactions')).toEqual({
      id: 'id-do-app', type: 'INVESTMENT', status: 'PENDING', amountCents: 29, date: '2026-11-21',
      paymentMethod: 'CASH', accountId: 'conta-esp', categoryId: 'cat-9',
    });
  });
});

describe('origem do lançamento', () => {
  const daIA = { id: 'x', tipo: 'Saída', data: '2026-11-21', dataDisplay: '', categoria: 'Energia', valor: 10, status: 'Pago', metodo: 'Pix', conta: 'Itaú', outroBanco: '', origem: 'assistente' } as const;

  it('vai na criação e na troca da lista, mas nunca na edição (a API recusa)', async () => {
    const fetchFalso = vi.fn<(url: string, opcoes: RequestInit) => Promise<Response>>((url) => {
      if (url.endsWith('/accounts')) return Promise.resolve(json({ id: 'c', name: 'Itaú', kind: 'BANK' }));
      if (url.endsWith('/categories')) return Promise.resolve(json({ id: 'k', type: 'EXPENSE', name: 'Energia' }));
      return Promise.resolve(json(transacao()));
    });
    vi.stubGlobal('fetch', fetchFalso);

    await createTransaction(daIA);
    await updateTransaction(daIA);
    await replaceTransactions([daIA]);

    const corpo = (metodo: string) => JSON.parse(fetchFalso.mock.calls.find(([u, o]) => u.includes('/transactions') && o.method === metodo)![1].body as string) as Record<string, unknown>;
    expect(corpo('POST').origin).toBe('ASSISTANT');
    expect(corpo('PATCH')).not.toHaveProperty('origin');
    expect((corpo('PUT').items as Record<string, unknown>[])[0].origin).toBe('ASSISTANT');
  });
});

describe('fetchAllTransactions', () => {
  it('busca todas as páginas', async () => {
    const fetchFalso = vi.fn((url: string) => {
      const pagina = Number(new URL(url, 'http://x').searchParams.get('page'));
      return Promise.resolve(json({ items: [transacao({ id: `t${pagina}` })], total: 250, page: pagina, pageSize: 100 }));
    });
    vi.stubGlobal('fetch', fetchFalso);

    const todas = await fetchAllTransactions();
    expect(todas.map((t) => t.id)).toEqual(['t1', 't2', 't3']);
  });
});

describe('replaceTransactions', () => {
  it('envia a lista inteira com banco e categoria pelo nome', async () => {
    const fetchFalso = vi.fn().mockResolvedValue(json({ total: 1 }));
    vi.stubGlobal('fetch', fetchFalso);

    await replaceTransactions([
      { id: 'a', tipo: 'Entrada', data: '2026-11-21', dataDisplay: '', categoria: 'Vendas', valor: 10, status: 'Pendente', metodo: 'Dinheiro', conta: 'X', outroBanco: '' },
    ]);

    const [url, opcoes] = fetchFalso.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/v1/transactions');
    expect(opcoes.method).toBe('PUT');
    expect(JSON.parse(opcoes.body as string)).toEqual({
      items: [{ id: 'a', type: 'INCOME', status: 'PENDING', amountCents: 1000, date: '2026-11-21', paymentMethod: 'CASH', accountName: 'Espécie', accountKind: 'CASH', categoryName: 'Vendas' }],
    });
  });
});

