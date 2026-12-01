import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { todayIn } from '../../domain/dates.js';
import { AssistantService, systemPrompt } from './assistant.service.js';
import { AssistantTools, TOOLS, type Page } from './assistant.tools.js';

/** Configuração da sessão de voz ao vivo: a mesma que vai travada na chave e que a tela manda ao conectar */
export interface LiveSetup {
  model: string;
  generationConfig: { responseModalities: ['AUDIO']; speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: string } } } };
  systemInstruction: { parts: [{ text: string }] };
  tools: [{ functionDeclarations: typeof TOOLS }];
  inputAudioTranscription: Record<string, never>;
  outputAudioTranscription: Record<string, never>;
  contextWindowCompression: { slidingWindow: Record<string, never> };
}

export interface LiveSession {
  /** Chave de uso único: a tela conecta direto no provedor com ela, sem ver a chave da API */
  token: string;
  setup: LiveSetup;
  url: string;
}

export abstract class LiveProvider {
  abstract readonly enabled: boolean;
  abstract readonly model: string;
  abstract readonly voice: string;
  abstract session(setup: LiveSetup): Promise<LiveSession>;
}

export class DisabledLiveProvider extends LiveProvider {
  readonly enabled = false;
  readonly model = '';
  readonly voice = '';
  session(): Promise<LiveSession> {
    return Promise.reject(new Error('Voz ao vivo desligada'));
  }
}

const LIVE_URL = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';
/** A conversa precisa começar em 1 min; depois disso a chave só serve para a sessão já aberta, por até 30 min */
const START_WINDOW = 60_000;
const SESSION_WINDOW = 30 * 60_000;

// Gemini Live: a chave da API fica aqui; a tela recebe uma chave temporária travada nesta configuração.
export class GeminiLive extends LiveProvider {
  readonly enabled = true;

  constructor(
    private readonly apiKey: string,
    readonly model: string,
    readonly voice: string,
  ) {
    super();
  }

  async session(setup: LiveSetup): Promise<LiveSession> {
    const now = Date.now();
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/auth_tokens', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey },
      body: JSON.stringify({
        uses: 1,
        expireTime: new Date(now + SESSION_WINDOW).toISOString(),
        newSessionExpireTime: new Date(now + START_WINDOW).toISOString(),
        bidiGenerateContentSetup: setup,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Gemini Live respondeu ${response.status}`);
    const { name } = (await response.json()) as { name?: string };
    if (!name) throw new Error('Gemini Live não devolveu a chave');
    return { token: name, setup, url: LIVE_URL };
  }
}

const LIVE_RULES = [
  'Esta é uma conversa por voz ao vivo: responda falando, curto e natural, em português do Brasil, sem ler listas.',
  'Se a pessoa disser "sim" ou "confirma" logo depois de você preparar algo para confirmar, a tela grava sozinha: responda só "Pronto, feito."',
  'Se ela se despedir, despeça-se em uma frase curta.',
];

@Injectable()
export class LiveService {
  private readonly logger = new Logger('AssistantLive');

  constructor(
    private readonly live: LiveProvider,
    private readonly assistant: AssistantService,
    private readonly tools: AssistantTools,
  ) {}

  get enabled(): boolean {
    return this.live.enabled && this.assistant.enabled;
  }

  /** Sessão nova com o que a IA precisa saber da pessoa agora (o mesmo do chat por texto) */
  async start(userId: string, page?: Page): Promise<LiveSession> {
    if (!this.enabled) throw new ServiceUnavailableException('Voz ao vivo desligada');
    const profile = await this.assistant.profile(userId);
    const snapshot = await this.tools.snapshot(userId).catch(() => undefined);
    const system = [systemPrompt({ ...profile, today: todayIn(profile.timezone), page, snapshot }), ...LIVE_RULES].join('\n');
    const setup: LiveSetup = {
      model: `models/${this.live.model}`,
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: this.live.voice } } } },
      systemInstruction: { parts: [{ text: system }] },
      tools: [{ functionDeclarations: TOOLS }],
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      contextWindowCompression: { slidingWindow: {} },
    };
    try {
      return await this.live.session(setup);
    } catch (error) {
      // Sem cota ou fora do ar: a tela segue com a voz de antes
      this.logger.warn(`Voz ao vivo indisponível: ${(error as Error).message}`);
      throw new ServiceUnavailableException('Voz ao vivo indisponível agora');
    }
  }
}
