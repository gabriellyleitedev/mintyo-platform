import { afterEach, describe, expect, it, vi } from 'vitest';
import { buscarNegocio, salvarNegocio } from './negocio';

const json = (corpo: unknown) => new Response(JSON.stringify(corpo), { status: 200, headers: { 'Content-Type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('perfil do negócio', () => {
  it('lê o que está salvo', async () => {
    const dados = { businessType: 'Padaria', city: 'São Paulo', businessSize: 'MEI', audience: 'PEOPLE', usage: 'BUSINESS' };
    const fetch = vi.fn(() => Promise.resolve(json(dados)));
    vi.stubGlobal('fetch', fetch);
    await expect(buscarNegocio()).resolves.toEqual(dados);
    expect(String((fetch.mock.calls[0] as unknown[])[0])).toContain('/users/me/business');
  });

  it('salva só o que mudou, com PUT', async () => {
    const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() => Promise.resolve(json({ businessType: null, city: null, businessSize: null, audience: null, usage: 'BUSINESS' })));
    vi.stubGlobal('fetch', fetch);
    await salvarNegocio({ city: '', businessSize: null });
    const [, init] = fetch.mock.calls[0];
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body as string)).toEqual({ city: '', businessSize: null });
  });
});
