import { Logger } from '@nestjs/common';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { joinWithPauses, splitForSpeech } from './speech-pauses.js';

export interface SpeechAudio {
  contentType: string;
  data: Buffer;
}

export abstract class SpeechProvider {
  abstract readonly name: string;
  abstract synthesize(text: string): Promise<SpeechAudio>;
}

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

export class EdgeSpeech extends SpeechProvider {
  readonly name = 'Edge';

  constructor(private readonly voice: string) {
    super();
  }

  /** O Edge grátis só aceita velocidade e tom: as pausas vêm de gerar frase por frase e juntar com silêncio */
  async synthesize(text: string): Promise<SpeechAudio> {
    const parts = splitForSpeech(text.replace(/&/g, 'e').replace(/</g, ' ').replace(/>/g, ' '));
    if (!parts.length) throw new Error('texto vazio');
    const audios = await Promise.all(parts.map((part) => this.speak(part.text)));
    return { contentType: 'audio/mpeg', data: joinWithPauses(audios, parts) };
  }

  private async speak(text: string): Promise<Buffer> {
    const tts = new MsEdgeTTS();
    try {
      await tts.setMetadata(this.voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text, { rate: '-4%' });
      const chunks: Buffer[] = [];
      const data = await new Promise<Buffer>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('timeout')), 15_000);
        audioStream.on('data', (chunk: Buffer) => chunks.push(chunk));
        audioStream.on('error', (error) => { clearTimeout(timer); reject(error); });
        audioStream.on('end', () => { clearTimeout(timer); resolve(Buffer.concat(chunks)); });
      });
      if (data.length < 500) throw new Error('resposta sem áudio');
      return data;
    } finally {
      tts.close();
    }
  }
}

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
        voice_settings: { stability: 0.7, similarity_boost: 0.8, style: 0, use_speaker_boost: true },
      },
    );
    return { contentType: 'audio/mpeg', data: Buffer.from(await response.arrayBuffer()) };
  }
}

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

export const FRASES_DE_ESPERA = ['Hum, deixa eu ver.', 'Só um instante.', 'Peraí, tô olhando aqui.'] as const;
const PAUSA_SEM_COTA = 10 * 60_000;

/** Tenta cada voz na ordem; se a cota de uma acabar, passa para a próxima. Sem nenhuma, a tela usa a do navegador. */
export class SpeechChain {
  private readonly logger = new Logger('Speech');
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
