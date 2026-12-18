export interface AiTool {
  name: string;
  description: string;
  parameters: { type: 'object'; properties: Record<string, unknown>; required?: string[] };
}

export interface AiToolCall {
  id?: string;
  name: string;
  args: Record<string, unknown>;
}

export type AiTurn =
  | { role: 'user'; text: string }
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

export class AiUnavailableError extends Error {}

export interface WebAnswer {
  text: string;
  sources: string[];
}

export abstract class AiProvider {
  abstract readonly enabled: boolean;
  abstract generate(request: AiRequest): Promise<AiReply>;
  abstract search(query: string): Promise<WebAnswer>;
}

export class DisabledAiProvider extends AiProvider {
  readonly enabled = false;

  generate(): Promise<AiReply> {
    return Promise.reject(new AiUnavailableError('Assistente desligado'));
  }

  search(): Promise<WebAnswer> {
    return Promise.reject(new AiUnavailableError('Assistente desligado'));
  }
}
