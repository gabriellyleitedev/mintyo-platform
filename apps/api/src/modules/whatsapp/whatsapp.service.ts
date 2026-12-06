import { Injectable, Logger } from '@nestjs/common';
import { AssistantService } from '../assistant/assistant.service.js';
import { readMessages, Transcriber, WhatsappApi, type IncomingMessage } from './whatsapp.api.js';

export const PHONE_BOOK = Symbol('PHONE_BOOK');

const MEMORY_MS = 30 * 60_000;
const MEMORY_TURNS = 10;
const SEEN_MAX = 500;

interface Chat {
  at: number;
  messages: { role: 'user' | 'assistant'; text: string }[];
}

/** "5511999999999=uuid,5511888888888=uuid" */
export function parsePhoneBook(raw: string | undefined): Map<string, string> {
  const book = new Map<string, string>();
  for (const pair of (raw ?? '').split(',')) {
    const [phone, userId] = pair.split('=').map((s) => s.trim());
    if (phone && userId) book.set(phone.replace(/\D/g, ''), userId);
  }
  return book;
}

@Injectable()
export class WhatsappService {
  private readonly logger = new Logger('WhatsApp');
  private readonly chats = new Map<string, Chat>();
  private readonly seen = new Set<string>();

  constructor(
    private readonly assistant: AssistantService,
    private readonly api: WhatsappApi,
    private readonly transcriber: Transcriber,
    private readonly phones: Map<string, string>,
  ) {}

  async handle(payload: unknown): Promise<void> {
    for (const message of readMessages(payload)) {
      if (this.seen.has(message.id)) continue;
      this.seen.add(message.id);
      if (this.seen.size > SEEN_MAX) this.seen.delete(this.seen.values().next().value as string);
      await this.answer(message).catch((error: unknown) => this.logger.warn(`Falha ao responder: ${(error as Error).message}`));
    }
  }

  private async answer(message: IncomingMessage): Promise<void> {
    const userId = this.phones.get(message.from);
    if (!userId) {
      this.logger.warn('Mensagem de um número que não está na lista, ignorada');
      return;
    }
    void this.api.markRead(message.id);

    const question = await this.questionOf(message);
    if (question === null) {
      await this.api.send(message.from, 'Por aqui eu entendo texto e áudio. Me manda de um jeito desses?');
      return;
    }
    if (!question) {
      await this.api.send(message.from, 'Não consegui ouvir direito esse áudio. Pode mandar de novo ou escrever?');
      return;
    }

    const chat = this.chatOf(message.from);
    chat.messages.push({ role: 'user', text: question.slice(0, 2000) });
    const { reply, actions } = await this.assistant.chat(userId, [...chat.messages]).catch((error: unknown) => {
      chat.messages.pop();
      throw error;
    });
    chat.messages.push({ role: 'assistant', text: reply });
    chat.messages.splice(0, Math.max(0, chat.messages.length - MEMORY_TURNS));

    const pending = actions.length ? '\n\nDeixei isso pronto no painel da Mintyo para você conferir e confirmar.' : '';
    await this.api.send(message.from, `${reply}${pending}`);
  }

  /** null: tipo que não entendo; '': áudio que não deu para transcrever */
  private async questionOf(message: IncomingMessage): Promise<string | null> {
    if (message.kind === 'text') return message.text?.trim() ?? '';
    if (message.kind !== 'audio' || !message.mediaId) return null;
    try {
      const { data, mimeType } = await this.api.downloadAudio(message.mediaId);
      return await this.transcriber.transcribe(data, mimeType);
    } catch (error) {
      this.logger.warn(`Áudio não transcrito: ${(error as Error).message}`);
      return '';
    }
  }

  private chatOf(phone: string): Chat {
    const now = Date.now();
    const current = this.chats.get(phone);
    if (current && now - current.at < MEMORY_MS) {
      current.at = now;
      return current;
    }
    const fresh: Chat = { at: now, messages: [] };
    this.chats.set(phone, fresh);
    return fresh;
  }
}
