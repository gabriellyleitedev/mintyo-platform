import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { MAX_CONVERSATIONS, titleOf, type ConversationsService } from '../src/modules/assistant/assistant.conversations.js';
import { ORIGEM_LIBERADA, carregarApp } from './support/app.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const sufixo = randomUUID().slice(0, 8);
const A = { id: randomUUID(), email: `conv-a-${sufixo}@teste.dev` };
const B = { id: randomUUID(), email: `conv-b-${sufixo}@teste.dev` };

let app: INestApplication<Server>;
let conversas: ConversationsService;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  for (const u of [A, B]) await prisma.user.create({ data: { ...u, firstName: 'Teste', lastName: 'Conversa', passwordHash: '!' } });
  app = await carregarApp({ NODE_ENV: 'test', AUTH_MODE: 'dev', DEV_USER_ID: A.id, CORS_ORIGINS: ORIGEM_LIBERADA, AI_PROVIDER: 'none' });
  const { ConversationsService: Servico } = await import('../src/modules/assistant/assistant.conversations.js');
  conversas = app.get(Servico);
});

afterAll(async () => {
  await app?.close();
  await prisma.user.deleteMany({ where: { id: { in: [A.id, B.id] } } });
  await prisma.$disconnect();
});

describe('Histórico de conversas (e2e)', () => {
  it('título é a primeira pergunta, curta', () => {
    expect(titleOf('  Quanto   entrou este mês? ')).toBe('Quanto entrou este mês?');
    expect(titleOf('a'.repeat(80))).toHaveLength(60);
  });

  it('guarda a pergunta, a resposta e os cards, e continua a mesma conversa', async () => {
    const cards = [{ kind: 'balance', balance: 100, monthChange: 10 }] as const;
    const id = await conversas.save(A.id, undefined, 'Quanto tenho?', 'Você tem R$ 1,00.', [...cards]);
    await conversas.save(A.id, id, 'E as contas?', 'Tudo em dia.');

    const lista = (await http().get('/api/v1/assistant/conversations').expect(200)).body as { id: string; title: string }[];
    expect(lista).toEqual([expect.objectContaining({ id, title: 'Quanto tenho?' })]);

    const conversa = (await http().get(`/api/v1/assistant/conversations/${id}`).expect(200)).body as Record<string, unknown>;
    expect(conversa).toEqual({
      id,
      title: 'Quanto tenho?',
      messages: [
        { role: 'user', text: 'Quanto tenho?' },
        { role: 'assistant', text: 'Você tem R$ 1,00.', cards },
        { role: 'user', text: 'E as contas?' },
        { role: 'assistant', text: 'Tudo em dia.' },
      ],
    });
  });

  it('cada um só vê, continua e apaga as próprias conversas', async () => {
    const daB = await conversas.save(B.id, undefined, 'Segredo do B', 'Ok.');
    await http().get(`/api/v1/assistant/conversations/${daB}`).expect(404);
    await http().delete(`/api/v1/assistant/conversations/${daB}`).expect(404);
    // Continuar a conversa do B pelo chat também não passa (antes de gastar a IA)
    await http().post('/api/v1/assistant/chat').send({ conversationId: daB, messages: [{ role: 'user', text: 'Oi' }] }).expect(404);
    expect(await prisma.conversation.count({ where: { userId: B.id } })).toBe(1);
  });

  it(`guarda só as ${MAX_CONVERSATIONS} mais recentes`, async () => {
    await prisma.conversation.createMany({
      data: Array.from({ length: MAX_CONVERSATIONS }, (_, i) => ({ userId: A.id, title: `Antiga ${i}`, updatedAt: new Date(Date.UTC(2020, 0, 1, 0, i)) })),
    });
    await conversas.save(A.id, undefined, 'A mais nova', 'Ok.');
    expect(await prisma.conversation.count({ where: { userId: A.id } })).toBe(MAX_CONVERSATIONS);
    expect(await prisma.conversation.count({ where: { userId: A.id, title: 'Antiga 0' } })).toBe(0);
    expect(await prisma.conversation.count({ where: { userId: A.id, title: 'A mais nova' } })).toBe(1);
  });

  it('apagar uma e apagar todas, sem tocar nas do B', async () => {
    const [primeira] = (await http().get('/api/v1/assistant/conversations').expect(200)).body as { id: string }[];
    await http().delete(`/api/v1/assistant/conversations/${primeira.id}`).expect(204);
    await http().delete('/api/v1/assistant/conversations').expect(204);
    expect((await http().get('/api/v1/assistant/conversations').expect(200)).body).toEqual([]);
    expect(await prisma.conversation.count({ where: { userId: B.id } })).toBe(1);
  });
});
