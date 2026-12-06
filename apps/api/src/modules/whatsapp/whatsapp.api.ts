import { createHmac, timingSafeEqual } from 'node:crypto';

export interface IncomingMessage {
  id: string;
  from: string;
  kind: 'text' | 'audio' | 'other';
  text?: string;
  mediaId?: string;
}

interface WebhookPayload {
  entry?: { changes?: { value?: { messages?: { id: string; from: string; type: string; text?: { body?: string }; audio?: { id?: string } }[] } }[] }[];
}

export function readMessages(payload: unknown): IncomingMessage[] {
  const out: IncomingMessage[] = [];
  for (const entry of (payload as WebhookPayload)?.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const m of change.value?.messages ?? []) {
        if (m.type === 'text' && m.text?.body) out.push({ id: m.id, from: m.from, kind: 'text', text: m.text.body });
        else if (m.type === 'audio' && m.audio?.id) out.push({ id: m.id, from: m.from, kind: 'audio', mediaId: m.audio.id });
        else out.push({ id: m.id, from: m.from, kind: 'other' });
      }
    }
  }
  return out;
}

export function validSignature(raw: Buffer | undefined, header: string | undefined, secret: string): boolean {
  if (!raw || !header?.startsWith('sha256=')) return false;
  const expected = createHmac('sha256', secret).update(raw).digest();
  const received = Buffer.from(header.slice(7), 'hex');
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export abstract class WhatsappApi {
  abstract send(to: string, text: string): Promise<void>;
  abstract markRead(messageId: string): Promise<void>;
  abstract downloadAudio(mediaId: string): Promise<{ data: Buffer; mimeType: string }>;
}

const GRAPH = 'https://graph.facebook.com/v21.0';

export class CloudApi extends WhatsappApi {
  constructor(
    private readonly token: string,
    private readonly phoneId: string,
  ) {
    super();
  }

  private headers() {
    return { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' };
  }

  async send(to: string, text: string): Promise<void> {
    const response = await fetch(`${GRAPH}/${this.phoneId}/messages`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body: text, preview_url: false } }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`WhatsApp recusou o envio (HTTP ${response.status})`);
  }

  async markRead(messageId: string): Promise<void> {
    await fetch(`${GRAPH}/${this.phoneId}/messages`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ messaging_product: 'whatsapp', status: 'read', message_id: messageId }),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => undefined);
  }

  async downloadAudio(mediaId: string): Promise<{ data: Buffer; mimeType: string }> {
    const info = await fetch(`${GRAPH}/${mediaId}`, { headers: this.headers(), signal: AbortSignal.timeout(10_000) });
    if (!info.ok) throw new Error(`Não achei o áudio (HTTP ${info.status})`);
    const { url, mime_type } = (await info.json()) as { url: string; mime_type?: string };
    const file = await fetch(url, { headers: { Authorization: `Bearer ${this.token}` }, signal: AbortSignal.timeout(20_000) });
    if (!file.ok) throw new Error(`Não baixei o áudio (HTTP ${file.status})`);
    return { data: Buffer.from(await file.arrayBuffer()), mimeType: (mime_type ?? 'audio/ogg').split(';')[0] };
  }
}

export abstract class Transcriber {
  abstract transcribe(audio: Buffer, mimeType: string): Promise<string>;
}

export class GeminiTranscriber extends Transcriber {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
  ) {
    super();
  }

  async transcribe(audio: Buffer, mimeType: string): Promise<string> {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Transcreva este áudio em português do Brasil. Responda só com o que a pessoa disse, sem comentários.' }, { inlineData: { mimeType, data: audio.toString('base64') } }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 512 },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`Transcrição indisponível (HTTP ${response.status})`);
    const body = (await response.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    return (body.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim();
  }
}

export class DisabledTranscriber extends Transcriber {
  transcribe(): Promise<string> {
    return Promise.resolve('');
  }
}
