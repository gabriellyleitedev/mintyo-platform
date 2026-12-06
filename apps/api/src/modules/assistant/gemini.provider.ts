import { AiProvider, AiUnavailableError, type AiReply, type AiRequest, type AiToolCall, type AiTurn } from './ai-provider.js';

interface GeminiPart {
  text?: string;
  thought?: boolean;
  functionCall?: { id?: string; name: string; args?: Record<string, unknown> };
  functionResponse?: { id?: string; name: string; response: Record<string, unknown> };
}

interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiPart[];
}

interface GeminiResponse {
  candidates?: { content?: GeminiContent; finishReason?: string }[];
}

const PAUSA_DO_PRINCIPAL = 10 * 60_000;
const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

export class GeminiProvider extends AiProvider {
  readonly enabled = true;

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly fallbackModel?: string,
  ) {
    super();
  }

  private principalPausadoAte = 0;

  async generate(request: AiRequest): Promise<AiReply> {
    const reserva = this.fallbackModel && this.fallbackModel !== this.model ? this.fallbackModel : null;
    if (reserva && Date.now() < this.principalPausadoAte) return this.generateWith(reserva, request, 15_000);
    try {
      return await this.generateWith(this.model, request, reserva ? 7_000 : 15_000);
    } catch (error) {
      if (!(error instanceof AiUnavailableError) || !reserva) throw error;
      this.principalPausadoAte = Date.now() + PAUSA_DO_PRINCIPAL;
      return this.generateWith(reserva, request, 15_000);
    }
  }

  private async generateWith(model: string, { system, tools, turns }: AiRequest, limite: number): Promise<AiReply> {
    const response = await fetch(`${BASE_URL}/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: toContents(turns),
        tools: tools.length ? [{ functionDeclarations: tools }] : undefined,
        generationConfig: { temperature: 0.3, maxOutputTokens: 2048 },
      }),
      signal: AbortSignal.timeout(limite),
    }).catch(() => {
      throw new AiUnavailableError('A IA não respondeu');
    });

    if (response.status === 429 || response.status >= 500) throw new AiUnavailableError(`IA indisponível (HTTP ${response.status})`);
    if (!response.ok) throw new Error(`O Gemini recusou o pedido (HTTP ${response.status})`);

    const content = ((await response.json()) as GeminiResponse).candidates?.[0]?.content;
    const parts = content?.parts ?? [];
    const calls: AiToolCall[] = parts
      .filter((p) => p.functionCall)
      .map((p) => ({ id: p.functionCall!.id, name: p.functionCall!.name, args: p.functionCall!.args ?? {} }));
    const text = parts
      .filter((p) => p.text && !p.thought)
      .map((p) => p.text)
      .join('')
      .trim();
    return { text, calls, raw: content };
  }
}

function toContents(turns: readonly AiTurn[]): GeminiContent[] {
  return turns.map((turn): GeminiContent => {
    switch (turn.role) {
      case 'user':
        return { role: 'user', parts: [{ text: turn.text }] };
      case 'model':
        return (turn.raw as GeminiContent | undefined) ?? {
          role: 'model',
          parts: [
            ...(turn.text ? [{ text: turn.text }] : []),
            ...turn.calls.map((c) => ({ functionCall: { id: c.id, name: c.name, args: c.args } })),
          ],
        };
      case 'tool':
        return {
          role: 'user',
          parts: turn.results.map((r) => ({ functionResponse: { id: r.id, name: r.name, response: { result: r.value } } })),
        };
    }
  });
}
