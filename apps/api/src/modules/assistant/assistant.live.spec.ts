import { ServiceUnavailableException } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AssistantService } from './assistant.service.js';
import type { AssistantTools } from './assistant.tools.js';
import { DisabledLiveProvider, GeminiLive, LiveService, type LiveProvider, type LiveSetup } from './assistant.live.js';

afterEach(() => vi.unstubAllGlobals());

const assistente = (enabled = true) =>
  ({ enabled, profile: () => Promise.resolve({ name: 'Gabi', assistantName: 'Mi', timezone: 'America/Sao_Paulo', memories: [] }) }) as unknown as AssistantService;
const ferramentas = { snapshot: () => Promise.resolve({ balance: 10 }) } as unknown as AssistantTools;

describe('GeminiLive', () => {
  it('pede uma chave de uso único travada na configuração, com a chave da API só no cabeçalho', async () => {
    const fetchFalso = vi.fn().mockResolvedValue(new Response(JSON.stringify({ name: 'auth_tokens/abc' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchFalso);
    const setup = { model: 'models/gemini-3.8-live' } as LiveSetup;

    const sessao = await new GeminiLive('chave-secreta-da-api-123', 'gemini-3.8-live', 'Aoede').session(setup);

    const [url, opcoes] = fetchFalso.mock.calls[0] as [string, RequestInit];
    expect(url).not.toContain('chave-secreta');
    expect((opcoes.headers as Record<string, string>)['x-goog-api-key']).toBe('chave-secreta-da-api-123');
    const corpo = JSON.parse(opcoes.body as string) as Record<string, unknown>;
    expect(corpo).toMatchObject({ uses: 1, bidiGenerateContentSetup: setup });
    expect(Date.parse(corpo.newSessionExpireTime as string) - Date.now()).toBeLessThanOrEqual(60_000);
    expect(sessao).toMatchObject({ token: 'auth_tokens/abc', setup });
    expect(sessao.url).toMatch(/^wss:\/\/.*BidiGenerateContentConstrained$/);
  });

  it('erro do provedor vira falha (a tela cai na voz de antes)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 429 })));
    await expect(new GeminiLive('chave-secreta-da-api-123', 'm', 'v').session({} as LiveSetup)).rejects.toThrow('429');
  });
});

describe('LiveService', () => {
  const provedor = (session = vi.fn((setup: LiveSetup) => Promise.resolve({ token: 't', setup, url: 'wss://x' }))) =>
    ({ enabled: true, model: 'gemini-3.8-live', voice: 'Aoede', session }) as unknown as LiveProvider;

  it('monta a sessão com as ferramentas, a voz e o que a IA sabe da pessoa', async () => {
    const { setup } = await new LiveService(provedor(), assistente(), ferramentas).start('u1', 'bills');
    const texto = setup.systemInstruction.parts[0].text;
    expect(setup.model).toBe('models/gemini-3.8-live');
    expect(setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName).toBe('Aoede');
    expect(setup.tools[0].functionDeclarations.map((t) => t.name)).toContain('settle_bill');
    expect(texto).toContain('Você fala com Gabi');
    expect(texto).toContain('A pessoa te chama de Mi');
    expect(texto).toContain('tela Contas');
    expect(texto).toContain('conversa por voz ao vivo');
  });

  it('desligada ou sem cota responde 503', async () => {
    await expect(new LiveService(new DisabledLiveProvider(), assistente(), ferramentas).start('u1')).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(new LiveService(provedor(), assistente(false), ferramentas).start('u1')).rejects.toBeInstanceOf(ServiceUnavailableException);
    const semCota = provedor(vi.fn(() => Promise.reject(new Error('Gemini Live respondeu 429'))));
    await expect(new LiveService(semCota, assistente(), ferramentas).start('u1')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
