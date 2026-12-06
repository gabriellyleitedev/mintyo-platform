import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSpeech } from './assistant.module.js';
import { ElevenLabsSpeech, GeminiSpeech, SpeechChain, SpeechProvider, findAudio } from './speech.js';

const CHAVE = 'chave-secreta-com-vinte-letras';

function respostas(...lista: Response[]) {
  const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() => Promise.resolve(lista.shift() ?? new Response(null, { status: 500 })));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

class VozFixa extends SpeechProvider {
  constructor(readonly name: string, private readonly falha: boolean) {
    super();
  }
  synthesize() {
    return this.falha ? Promise.reject(new Error('sem cota')) : Promise.resolve({ contentType: 'audio/wav', data: Buffer.from(this.name) });
  }
}

describe('Voz do Assistente', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('ElevenLabs: chave no cabeçalho, voz na URL, português e áudio mp3', async () => {
    const fetch = respostas(new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
    const audio = await new ElevenLabsSpeech(CHAVE, 'vozAbc1234567', 'eleven_flash_v2_5').synthesize('Oi, Gabi.');

    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('https://api.elevenlabs.io/v1/text-to-speech/vozAbc1234567?output_format=mp3_44100_128');
    expect(url).not.toContain(CHAVE);
    expect((init.headers as Record<string, string>)['xi-api-key']).toBe(CHAVE);
    expect(JSON.parse(init.body as string)).toMatchObject({ text: 'Oi, Gabi.', model_id: 'eleven_flash_v2_5' });
    expect(audio).toEqual({ contentType: 'audio/mpeg', data: Buffer.from([1, 2, 3]) });
  });

  it('Gemini: acha o áudio em base64 na resposta e devolve wav', async () => {
    const base64 = Buffer.from('a'.repeat(200)).toString('base64');
    const fetch = respostas(new Response(JSON.stringify({ steps: [{ content: [{ type: 'audio', mime_type: 'audio/wav', data: base64 }] }] }), { status: 200 }));
    const audio = await new GeminiSpeech(CHAVE, 'gemini-3.8-flash-tts', 'Sulafat').synthesize('Oi');

    const [url, init] = fetch.mock.calls[0];
    expect(url).not.toContain(CHAVE);
    expect(JSON.parse(init.body as string)).toMatchObject({ model: 'gemini-3.8-flash-tts', generation_config: { speech_config: [{ voice: 'Sulafat' }] } });
    expect(audio.contentType).toBe('audio/wav');
    expect(audio.data.toString()).toBe('a'.repeat(200));
  });

  it('erro do provedor não repassa o corpo (pode citar a chave)', async () => {
    respostas(new Response(`chave ${CHAVE} inválida`, { status: 401 }));
    await expect(new ElevenLabsSpeech(CHAVE, 'vozAbc1234567', 'm').synthesize('Oi')).rejects.toThrow(/^HTTP 401$/);
  });

  it('findAudio ignora textos curtos e acha o áudio em qualquer nível', () => {
    expect(findAudio({ data: 'curto' })).toBeNull();
    expect(findAudio({ a: [{ b: { data: 'x'.repeat(150) } }] })).toBe('x'.repeat(150));
  });

  it('sem cota na primeira voz, usa a próxima; sem nenhuma, devolve null', async () => {
    const cadeia = new SpeechChain([new VozFixa('eleven', true), new VozFixa('gemini', false)]);
    expect((await cadeia.synthesize('Oi'))?.data.toString()).toBe('gemini');
    expect(await new SpeechChain([new VozFixa('eleven', true)]).synthesize('Oi')).toBeNull();
    expect(new SpeechChain([]).enabled).toBe(false);
  });

  it('voz sem cota (429) fica de lado e não é tentada de novo a cada fala', async () => {
    let tentativas = 0;
    const semCota = new (class extends SpeechProvider {
      readonly name = 'sem-cota';
      synthesize() {
        tentativas++;
        return Promise.reject(new Error('HTTP 429'));
      }
    })();
    const cadeia = new SpeechChain([semCota, new VozFixa('reserva', false)]);
    expect((await cadeia.synthesize('Oi um'))?.data.toString()).toBe('reserva');
    expect((await cadeia.synthesize('Oi dois'))?.data.toString()).toBe('reserva');
    expect(tentativas).toBe(1);
  });

  it('frase curta repetida não gasta cota de novo', async () => {
    let chamadas = 0;
    const voz = new (class extends SpeechProvider {
      readonly name = 'contadora';
      synthesize() {
        chamadas++;
        return Promise.resolve({ contentType: 'audio/wav', data: Buffer.from('x') });
      }
    })();
    const cadeia = new SpeechChain([voz]);
    await cadeia.synthesize('Pronto, lancei.');
    await cadeia.synthesize('Pronto, lancei.');
    await cadeia.synthesize('x'.repeat(200));
    await cadeia.synthesize('x'.repeat(200));
    expect(chamadas).toBe(3);
  });

  it('monta a fila: a voz escolhida nos dois modelos, a ElevenLabs por último', () => {
    const base = { EDGE_TTS_VOICE: '', ELEVENLABS_VOICE_ID: 'vozAbc1234567', ELEVENLABS_MODEL: 'm', GEMINI_TTS_MODEL: 't', GEMINI_TTS_FALLBACK_MODEL: 't-lite', GEMINI_TTS_VOICE: 'Aoede' };
    const nomes = (c: SpeechChain) => (c as unknown as { providers: SpeechProvider[] }).providers.map((p) => p.name);
    expect(nomes(createSpeech({ ...base, AI_PROVIDER: 'gemini', GEMINI_API_KEY: CHAVE, ELEVENLABS_API_KEY: CHAVE }))).toEqual(['Gemini (t)', 'Gemini (t-lite)', 'ElevenLabs']);
    expect(nomes(createSpeech({ ...base, AI_PROVIDER: 'gemini', GEMINI_API_KEY: CHAVE }))).toEqual(['Gemini (t)', 'Gemini (t-lite)']);
    expect(nomes(createSpeech({ ...base, AI_PROVIDER: 'none' }))).toEqual([]);
    expect(nomes(createSpeech({ ...base, EDGE_TTS_VOICE: 'pt-BR-FranciscaNeural', AI_PROVIDER: 'gemini', GEMINI_API_KEY: CHAVE }))).toEqual(['Edge', 'Gemini (t)', 'Gemini (t-lite)']);
    expect(nomes(createSpeech({ ...base, ELEVENLABS_VOICE_ID: undefined, AI_PROVIDER: 'gemini', GEMINI_API_KEY: CHAVE, ELEVENLABS_API_KEY: CHAVE }))).toEqual(['Gemini (t)', 'Gemini (t-lite)']);
  });
});
