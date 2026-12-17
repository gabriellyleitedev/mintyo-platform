import { describe, expect, it, vi } from 'vitest';
import { PluggyClient, PluggyUnavailableError } from './pluggy.client.js';

const config = { clientId: 'id', clientSecret: 'segredo', itemIds: ['item-1', 'item-2'] };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function fakePluggy(routes: Record<string, unknown>) {
  return vi.fn((url: string) => {
    const path = url.replace('https://api.pluggy.ai', '');
    if (path === '/auth') return Promise.resolve(json({ apiKey: 'chave' }));
    return Promise.resolve(path in routes ? json(routes[path]) : json({}, 404));
  }) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

describe('PluggyClient', () => {
  it('junta as contas de todas as conexões e autentica uma vez só', async () => {
    const request = fakePluggy({
      '/accounts?itemId=item-1': { results: [{ id: 'a1' }] },
      '/accounts?itemId=item-2': { results: [{ id: 'a2' }, { id: 'a3' }] },
    });
    const client = new PluggyClient(config, request);
    expect((await client.accounts()).map((a) => a.id)).toEqual(['a1', 'a2', 'a3']);
    await client.accounts();
    expect(request.mock.calls.filter(([url]) => (url as string).endsWith('/auth'))).toHaveLength(1);
  });

  it('segue o cursor até a última página', async () => {
    const request = fakePluggy({
      '/v2/transactions?accountId=c': { results: [{ id: '1' }], next: 'https://api.pluggy.ai/v2/transactions?accountId=c&after=x' },
      '/v2/transactions?accountId=c&after=x': { results: [{ id: '2' }], next: null },
    });
    const result = await new PluggyClient(config, request).transactions('c');
    expect(result.map((t) => t.id)).toEqual(['1', '2']);
  });

  it('avisa quando as credenciais não valem e quando a Pluggy falha', async () => {
    const recusa = vi.fn(() => Promise.resolve(json({}, 403))) as unknown as typeof fetch;
    await expect(new PluggyClient(config, recusa).accounts()).rejects.toBeInstanceOf(PluggyUnavailableError);
    await expect(new PluggyClient(config, fakePluggy({})).transactions('c')).rejects.toThrow('404');
  });
});
