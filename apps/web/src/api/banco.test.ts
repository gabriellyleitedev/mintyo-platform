import { afterEach, describe, expect, it, vi } from 'vitest';
import { atualizarDoBanco, buscarStatusBanco, previaDoBanco } from './banco';

const json = (corpo: unknown) => new Response(JSON.stringify(corpo), { status: 200, headers: { 'Content-Type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('banco', () => {
  it('pergunta o status, pede a prévia e sincroniza, cada um na sua rota', async () => {
    const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() => Promise.resolve(json({ connected: true, accounts: [], imported: 3 })));
    vi.stubGlobal('fetch', fetch);
    await buscarStatusBanco();
    await previaDoBanco();
    await atualizarDoBanco();
    const chamadas = fetch.mock.calls.map(([url, init]) => `${init.method ?? 'GET'} ${String(url).split('/api/v1')[1]}`);
    expect(chamadas).toEqual(['GET /bank/status', 'POST /bank/preview', 'POST /bank/sync']);
  });
});
