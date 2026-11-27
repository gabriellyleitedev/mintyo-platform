/** Ferramenta que a IA pode pedir para a API executar (parâmetros em JSON Schema). */
export interface AiTool {
  name: string;
  description: string;
  parameters: { type: 'object'; properties: Record<string, unknown>; required?: string[] };
}

export interface AiToolCall {
  /** Alguns provedores numeram as chamadas; a resposta volta com o mesmo id */
  id?: string;
  name: string;
  args: Record<string, unknown>;
}

export type AiTurn =
  | { role: 'user'; text: string }
  /** `raw` é a resposta do provedor como veio: ele precisa dela de volta igual (ex.: assinatura do raciocínio). */
  | { role: 'model'; text: string; calls: AiToolCall[]; raw?: unknown }
  | { role: 'tool'; results: { id?: string; name: string; value: unknown }[] };

export interface AiRequest {
  system: string;
  tools: readonly AiTool[];
  turns: readonly AiTurn[];
}

export interface AiReply {
  text: string;
  calls: AiToolCall[];
  raw?: unknown;
}

/** A IA está sem cota ou fora do ar: a tela avisa e a pessoa tenta de novo depois. */
export class AiUnavailableError extends Error {}

export abstract class AiProvider {
  abstract readonly enabled: boolean;
  abstract generate(request: AiRequest): Promise<AiReply>;
}

export class DisabledAiProvider extends AiProvider {
  readonly enabled = false;

  generate(): Promise<AiReply> {
    return Promise.reject(new AiUnavailableError('Assistente desligado'));
  }
}
