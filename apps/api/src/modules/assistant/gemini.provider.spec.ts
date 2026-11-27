import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiUnavailableError } from './ai-provider.js';
import { GeminiProvider } from './gemini.provider.js';
import { TOOLS } from './assistant.tools.js';

const CHAVE = 'chave-secreta-com-vinte-letras';

function respostaFalsa(status: number, corpo: unknown = {}) {
  const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() => Promise.resolve(new Response(JSON.stringify(corpo), { status })));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

const pedido = {
  system: 'Seja breve',
  tools: [{ name: 'get_overview', description: 'Saldo', parameters: { type: 'object' as const, properties: {} } }],
  turns: [{ role: 'user' as const, text: 'Oi' }],
};

describe('GeminiProvider', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('manda a chave no cabeçalho (nunca na URL) e lê texto e chamadas, sem o raciocínio', async () => {
    const fetch = respostaFalsa(200, {
      candidates: [{ content: { role: 'model', parts: [{ text: 'pensando', thought: true }, { text: 'Olá' }, { functionCall: { id: 'a', name: 'get_overview', args: {} } }] } }],
    });
    const resposta = await new GeminiProvider(CHAVE, 'gemini-3.8-flash').generate(pedido);

    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent');
    expect(url).not.toContain(CHAVE);
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(CHAVE);
    expect(JSON.parse(init.body as string)).toMatchObject({ systemInstruction: { parts: [{ text: 'Seja breve' }] }, tools: [{ functionDeclarations: pedido.tools }] });

    expect(resposta.text).toBe('Olá');
    expect(resposta.calls).toEqual([{ id: 'a', name: 'get_overview', args: {} }]);
  });

  it('devolve a resposta original da IA e o resultado da ferramenta no formato do Gemini', async () => {
    const fetch = respostaFalsa(200, { candidates: [{ content: { role: 'model', parts: [{ text: 'ok' }] } }] });
    const raw = { role: 'model', parts: [{ functionCall: { name: 'get_overview', args: {} }, thoughtSignature: 'abc' }] };
    await new GeminiProvider(CHAVE, 'm').generate({
      ...pedido,
      turns: [...pedido.turns, { role: 'model', text: '', calls: [], raw }, { role: 'tool', results: [{ id: 'a', name: 'get_overview', value: { saldo: 1 } }] }],
    });
    const { contents } = JSON.parse(fetch.mock.calls[0][1].body as string) as { contents: unknown[] };
    expect(contents[1]).toEqual(raw);
    expect(contents[2]).toEqual({ role: 'user', parts: [{ functionResponse: { id: 'a', name: 'get_overview', response: { result: { saldo: 1 } } } }] });
  });

  it.each([429, 503])('HTTP %i vira IA indisponível', async (status) => {
    respostaFalsa(status);
    await expect(new GeminiProvider(CHAVE, 'm').generate(pedido)).rejects.toThrow(AiUnavailableError);
  });

  it('outro erro não repassa o corpo da resposta', async () => {
    respostaFalsa(400, { error: { message: `API key ${CHAVE} inválida` } });
    await expect(new GeminiProvider(CHAVE, 'm').generate(pedido)).rejects.toThrow(/^O Gemini recusou o pedido \(HTTP 400\)$/);
  });

  it('modelo principal lotado: tenta o reserva', async () => {
    const respostas = [new Response('{}', { status: 503 }), new Response(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: 'Oi' }] } }] }), { status: 200 })];
    const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() => Promise.resolve(respostas.shift()!));
    vi.stubGlobal('fetch', fetch);
    const resposta = await new GeminiProvider(CHAVE, 'principal', 'reserva').generate(pedido);
    expect(resposta.text).toBe('Oi');
    expect(fetch.mock.calls.map(([url]) => url.split('/').at(-1))).toEqual(['principal:generateContent', 'reserva:generateContent']);
  });

  it('depois de o principal recusar, vai direto no reserva (sem esperar de novo)', async () => {
    const ok = () => new Response(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: 'Oi' }] } }] }), { status: 200 });
    const respostas = [new Response('{}', { status: 503 }), ok(), ok()];
    const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() => Promise.resolve(respostas.shift()!));
    vi.stubGlobal('fetch', fetch);
    const ia = new GeminiProvider(CHAVE, 'principal', 'reserva');
    await ia.generate(pedido);
    await ia.generate(pedido);
    expect(fetch.mock.calls.map(([url]) => url.split('/').at(-1))).toEqual(['principal:generateContent', 'reserva:generateContent', 'reserva:generateContent']);
  });

  // O Gemini recusa (HTTP 400) opções que não sejam texto: aconteceu com os prazos do Fluxo
  it('as opções (enum) de todas as ferramentas são texto', () => {
    const enums: unknown[] = [];
    const juntar = (v: unknown) => {
      if (!v || typeof v !== 'object') return;
      const o = v as Record<string, unknown>;
      if (Array.isArray(o.enum)) enums.push(...(o.enum as unknown[]));
      Object.values(o).forEach(juntar);
    };
    TOOLS.forEach((t) => juntar(t.parameters));
    expect(enums.length).toBeGreaterThan(0);
    expect(enums.filter((e) => typeof e !== 'string')).toEqual([]);
  });
});
