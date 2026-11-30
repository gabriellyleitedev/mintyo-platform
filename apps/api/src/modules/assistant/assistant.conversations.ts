import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { ScreenCard } from './assistant.cards.js';

// Histórico das conversas com a IA: cada pergunta e resposta ficam salvas, só para a dona da conta
export const MAX_CONVERSATIONS = 100;
const LIST_LIMIT = 50;
const TITLE_LENGTH = 60;

export interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: Date;
}

export interface SavedMessage {
  role: 'user' | 'assistant';
  text: string;
  cards?: ScreenCard[];
}

/** Título da conversa: a primeira pergunta, curta */
export function titleOf(question: string): string {
  const text = question.replace(/\s+/g, ' ').trim();
  return text.length <= TITLE_LENGTH ? text : `${text.slice(0, TITLE_LENGTH - 1).trimEnd()}…`;
}

@Injectable()
export class ConversationsService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string): Promise<ConversationSummary[]> {
    return this.prisma.conversation.findMany({
      where: { userId },
      select: { id: true, title: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: LIST_LIMIT,
    });
  }

  async get(userId: string, id: string) {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id, userId },
      select: {
        id: true,
        title: true,
        messages: { select: { role: true, text: true, cards: true }, orderBy: { createdAt: 'asc' } },
      },
    });
    if (!conversation) throw new NotFoundException('Conversa não encontrada');
    return {
      ...conversation,
      messages: conversation.messages.map((m): SavedMessage => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        text: m.text,
        ...(m.cards ? { cards: m.cards as unknown as ScreenCard[] } : {}),
      })),
    };
  }

  /** Conversa de outra pessoa responde 404, igual a uma que não existe */
  async assertOwner(userId: string, id: string): Promise<void> {
    if (!(await this.prisma.conversation.count({ where: { id, userId } }))) throw new NotFoundException('Conversa não encontrada');
  }

  /** Guarda a pergunta e a resposta; sem id, começa uma conversa nova. Devolve o id. */
  async save(userId: string, id: string | undefined, question: string, reply: string, cards?: ScreenCard[]): Promise<string> {
    const messages: Prisma.ConversationMessageCreateWithoutConversationInput[] = [
      { role: 'user', text: question },
      { role: 'assistant', text: reply, ...(cards?.length ? { cards: cards as unknown as Prisma.InputJsonValue } : {}) },
    ];
    if (id) {
      await this.prisma.conversation.update({ where: { id, userId }, data: { messages: { create: messages } } });
      return id;
    }
    const created = await this.prisma.conversation.create({
      data: { userId, title: titleOf(question), messages: { create: messages } },
      select: { id: true },
    });
    // Só as 100 mais recentes ficam
    const old = await this.prisma.conversation.findMany({
      where: { userId },
      select: { id: true },
      orderBy: { updatedAt: 'desc' },
      skip: MAX_CONVERSATIONS,
    });
    if (old.length) await this.prisma.conversation.deleteMany({ where: { userId, id: { in: old.map((c) => c.id) } } });
    return created.id;
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.conversation.deleteMany({ where: { id, userId } });
    if (count === 0) throw new NotFoundException('Conversa não encontrada');
  }

  async removeAll(userId: string): Promise<void> {
    await this.prisma.conversation.deleteMany({ where: { userId } });
  }
}
