import { Logger } from '@nestjs/common';

export interface SpeechAudio {
  /** audio/mpeg (ElevenLabs) ou audio/wav (Gemini) */
  contentType: string;
  data: Buffer;
}

export abstract class SpeechProvider {
  abstract readonly name: string;
  abstract synthesize(text: string): Promise<SpeechAudio>;
}

// A chave vai no cabeçalho, nunca na URL; o corpo dos erros não é repassado (pode citar a chave).
async function post(url: string, headers: Record<string, string>, body: unknown): Promise<Response> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

/** Último recurso antes da voz do navegador. Plano grátis: ~10 min de fala por mês. */
export class ElevenLabsSpeech extends SpeechProvider {
  readonly name = 'ElevenLabs';

  constructor(
    private readonly apiKey: string,
    private readonly voiceId: string,
    private readonly model: string,
  ) {
    super();
  }

  async synthesize(text: string): Promise<SpeechAudio> {
    const response = await post(
      `https://api.elevenlabs.io/v1/text-to-speech/${this.voiceId}?output_format=mp3_44100_128`,
      { 'xi-api-key': this.apiKey, Accept: 'audio/mpeg' },
      {
        text,
        model_id: this.model,
        // Estável: solta demais, a voz fica exagerada
        voice_settings: { stability: 0.7, similarity_boost: 0.8, style: 0, use_speaker_boost: true },
      },
    );
    return { contentType: 'audio/mpeg', data: Buffer.from(await response.arrayBuffer()) };
  }
}

/** A voz da Treeyo: Gemini com a voz escolhida, natural e acolhedora (mesma chave da IA). */
export class GeminiSpeech extends SpeechProvider {
  get name() {
    return `Gemini (${this.model})`;
  }

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly voice: string,
  ) {
    super();
  }

  async synthesize(text: string): Promise<SpeechAudio> {
    const response = await post(
      'https://generativelanguage.googleapis.com/v1beta/interactions',
      { 'x-goog-api-key': this.apiKey },
      {
        model: this.model,
        input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style: 'natural e acolhedora, conversando' }] }] }],
        response_format: { type: 'audio' },
        generation_config: { speech_config: [{ voice: this.voice }] },
      },
    );
    const base64 = findAudio(await response.json());
    if (!base64) throw new Error('resposta sem áudio');
    return { contentType: 'audio/wav', data: Buffer.from(base64, 'base64') };
  }
}

// O áudio vem em base64 num campo "data" dentro dos passos da resposta: procura sem depender do caminho exato.
export function findAudio(value: unknown, depth = 0): string | null {
  if (depth > 8 || value === null || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (typeof record.data === 'string' && record.data.length > 100) return record.data;
  for (const child of Object.values(record)) {
    const found = findAudio(child, depth + 1);
    if (found) return found;
  }
  return null;
}

const CACHE_MAX = 40;
const CACHE_ATE = 80;

/** O que ela diz quando a resposta demora, como uma pessoa faria. Só com a voz natural do navegador (a do servidor tem cota pequena). */
export const FRASES_DE_ESPERA = ['Hum, deixa eu ver.', 'Só um instante.', 'Peraí, tô olhando aqui.'] as const;
// Voz recusada (cota do dia ou do minuto): fica de lado um tempo em vez de gastar pedidos à toa
const PAUSA_SEM_COTA = 10 * 60_000;

/** Tenta cada voz na ordem; se a cota de uma acabar, passa para a próxima. Sem nenhuma, a tela usa a do navegador. */
export class SpeechChain {
  private readonly logger = new Logger('Speech');
  // Frases curtas se repetem ("Oi, Gabi...", "Pronto, lancei."): guardadas, não gastam cota de novo
  private readonly cache = new Map<string, SpeechAudio>();
  private readonly pausadaAte = new Map<SpeechProvider, number>();

  constructor(private readonly providers: readonly SpeechProvider[]) {}

  get enabled(): boolean {
    return this.providers.length > 0;
  }

  async synthesize(text: string): Promise<SpeechAudio | null> {
    const guardada = this.cache.get(text);
    if (guardada) return guardada;
    for (const provider of this.providers) {
      if (Date.now() < (this.pausadaAte.get(provider) ?? 0)) continue;
      try {
        const audio = await provider.synthesize(text);
        if (text.length <= CACHE_ATE) {
          if (this.cache.size >= CACHE_MAX) this.cache.delete(this.cache.keys().next().value!);
          this.cache.set(text, audio);
        }
        return audio;
      } catch (error) {
        const motivo = (error as Error).message;
        if (motivo === 'HTTP 429') this.pausadaAte.set(provider, Date.now() + PAUSA_SEM_COTA);
        this.logger.warn(`Voz ${provider.name} falhou: ${motivo}`);
      }
    }
    return null;
  }
}
