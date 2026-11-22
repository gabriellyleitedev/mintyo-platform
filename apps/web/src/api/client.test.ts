import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from './client';

function responder(status: number, corpo?: unknown) {
  const fetchFalso = vi.fn().mockResolvedValue(
    new Response(corpo === undefined ? null : JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } }),
  );
  vi.stubGlobal('fetch', fetchFalso);
  return fetchFalso;
}

afterEach(() => vi.unstubAllGlobals());

describe('api', () => {
  it('monta a URL com os filtros e ignora os vazios', async () => {
    const fetchFalso = responder(200, []);
    await api('/transactions', { query: { from: '2026-11-01', type: undefined, page: 2 } });
    expect(fetchFalso.mock.calls[0][0]).toBe('/api/v1/transactions?from=2026-11-01&page=2');
  });

  it('envia o corpo em JSON', async () => {
    const fetchFalso = responder(200, { id: '1' });
    await expect(api('/accounts', { method: 'POST', body: { name: 'Itaú' } })).resolves.toEqual({ id: '1' });
    const [, opcoes] = fetchFalso.mock.calls[0] as [string, RequestInit];
    expect(opcoes).toMatchObject({ method: 'POST', body: '{"name":"Itaú"}', headers: { 'Content-Type': 'application/json' } });
  });

  it('resposta 204 vira undefined', async () => {
    responder(204);
    await expect(api('/transactions/1', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('erro da API vira ApiError com a mensagem dela', async () => {
    responder(400, { statusCode: 400, message: ['O valor precisa ser maior que zero', 'Esse valor é alto demais'] });
    await expect(api('/transactions')).rejects.toEqual(
      new ApiError(400, 'O valor precisa ser maior que zero. Esse valor é alto demais'),
    );
  });

  it('erro 5xx sem mensagem (API desligada atrás do proxy) sugere ligar a API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 502 })));
    await expect(api('/health')).rejects.toThrow('O servidor não respondeu. Confira se a API está ligada.');
  });

  it('servidor desligado vira mensagem clara', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(api('/health')).rejects.toThrow(/Sem conexão com o servidor/);
    await expect(api('/health')).rejects.toHaveProperty('status', 0);
  });
});
