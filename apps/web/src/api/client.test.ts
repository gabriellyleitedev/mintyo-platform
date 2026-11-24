import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, definirSessao } from './client';
import type { Sessao } from './types';

function responder(status: number, corpo?: unknown) {
  const fetchFalso = vi.fn().mockResolvedValue(
    new Response(corpo === undefined ? null : JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } }),
  );
  vi.stubGlobal('fetch', fetchFalso);
  return fetchFalso;
}

const sessao = (token: string): Sessao => ({ accessToken: token, expiresIn: 900, user: { id: '1', email: 'a@b.dev', firstName: 'Ana', lastName: 'Souza' } });
const json = (status: number, corpo?: unknown) =>
  new Response(corpo === undefined ? null : JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => {
  vi.unstubAllGlobals();
  definirSessao(null);
});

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

  it('erro 5xx sem mensagem vira aviso genérico, sem detalhe do servidor', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 502 })));
    await expect(api('/health')).rejects.toThrow('O servidor não respondeu. Tente de novo em instantes.');
  });

  it('servidor que não responde a tempo vira mensagem clara', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('demorou', 'TimeoutError')));
    await expect(api('/health')).rejects.toEqual(new ApiError(0, 'O servidor não respondeu a tempo. Tente de novo em instantes.'));
  });

  it('servidor desligado vira mensagem clara', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(api('/health')).rejects.toThrow(/Sem conexão com o servidor/);
    await expect(api('/health')).rejects.toHaveProperty('status', 0);
  });

  it('com sessão, manda o token de acesso no cabeçalho', async () => {
    const fetchFalso = responder(200, {});
    definirSessao(sessao('token-1'));
    await api('/users/me');
    const [, opcoes] = fetchFalso.mock.calls[0] as [string, RequestInit];
    expect(opcoes.headers).toMatchObject({ Authorization: 'Bearer token-1' });
  });

  it('token vencido: renova uma vez e repete o pedido com o token novo', async () => {
    const fetchFalso = vi.fn()
      .mockResolvedValueOnce(json(401, { message: 'Faça login' }))
      .mockResolvedValueOnce(json(200, sessao('token-2')))
      .mockResolvedValueOnce(json(200, { ok: true }));
    vi.stubGlobal('fetch', fetchFalso);
    definirSessao(sessao('token-1'));
    await expect(api('/users/me')).resolves.toEqual({ ok: true });
    expect(fetchFalso.mock.calls[1][0]).toBe('/api/v1/auth/refresh');
    expect((fetchFalso.mock.calls[2] as [string, RequestInit])[1].headers).toMatchObject({ Authorization: 'Bearer token-2' });
  });

  it('renovação recusada encerra a sessão e devolve o 401', async () => {
    const aoMudar = vi.fn();
    const { observarSessao } = await import('./client');
    observarSessao(aoMudar);
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(json(401, { message: 'Faça login' }))
      .mockResolvedValueOnce(json(401, { message: 'Sua sessão terminou. Entre de novo.' })));
    definirSessao(sessao('token-1'));
    await expect(api('/users/me')).rejects.toHaveProperty('status', 401);
    expect(aoMudar).toHaveBeenLastCalledWith(null);
  });

  it.each([429, 502])('renovação com erro passageiro (%i) não encerra a sessão', async (status) => {
    const { observarSessao } = await import('./client');
    definirSessao(sessao('token-1'));
    const aoMudar = vi.fn();
    observarSessao(aoMudar);
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(json(401, { message: 'Faça login' }))
      .mockResolvedValueOnce(json(status)));
    await expect(api('/users/me')).rejects.toHaveProperty('status', status);
    expect(aoMudar).not.toHaveBeenCalled();
  });

  it('renovação sem conexão não encerra a sessão', async () => {
    const { observarSessao } = await import('./client');
    definirSessao(sessao('token-1'));
    const aoMudar = vi.fn();
    observarSessao(aoMudar);
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(json(401, { message: 'Faça login' }))
      .mockRejectedValueOnce(new TypeError('Failed to fetch')));
    await expect(api('/users/me')).rejects.toHaveProperty('status', 0);
    expect(aoMudar).not.toHaveBeenCalled();
  });
});
