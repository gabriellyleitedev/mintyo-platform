import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../src/generated/prisma/client.js';
import type { AssistantTools } from '../src/modules/assistant/assistant.tools.js';
import { ORIGEM_LIBERADA, carregarApp } from './support/app.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const sufixo = randomUUID().slice(0, 8);
const A = { id: randomUUID(), email: `mem-a-${sufixo}@teste.dev`, firstName: 'Gabrielly' };
const B = { id: randomUUID(), email: `mem-b-${sufixo}@teste.dev`, firstName: 'Bruno' };

let app: INestApplication<Server>;
let tools: AssistantTools;
const lembrar = (userId: string, kind: string, value: string) => tools.run(userId, { name: 'remember', args: { kind, value } });

beforeAll(async () => {
  for (const u of [A, B]) {
    await prisma.user.create({ data: { ...u, lastName: 'Memória', passwordHash: '!', settings: { create: {} } } });
  }
  app = await carregarApp({ NODE_ENV: 'test', AUTH_MODE: 'dev', DEV_USER_ID: A.id, CORS_ORIGINS: ORIGEM_LIBERADA, AI_PROVIDER: 'none' });
  const { AssistantTools: Ferramentas } = await import('../src/modules/assistant/assistant.tools.js');
  tools = app.get(Ferramentas);
});

afterAll(async () => {
  await app?.close();
  await prisma.user.deleteMany({ where: { id: { in: [A.id, B.id] } } });
  await prisma.$disconnect();
});

describe('Memória da IA (e2e)', () => {
  it('"me chama de Gabi" e "vou te chamar de Mi" ficam na conta e voltam no status', async () => {
    expect((await lembrar(A.id, 'call_me', 'Gabi')).value).toEqual({ saved: 'call_me', name: 'Gabi' });
    expect((await lembrar(A.id, 'my_name', 'Mi')).value).toEqual({ saved: 'my_name', name: 'Mi' });
    const status = (await request(app.getHttpServer()).get('/api/v1/assistant/status').expect(200)).body as Record<string, unknown>;
    expect(status).toMatchObject({ name: 'Gabi', assistantName: 'Mi' });
  });

  it('chamar de "Mintyo" de novo volta ao nome normal', async () => {
    expect((await lembrar(A.id, 'my_name', 'mintyo')).value).toEqual({ saved: 'my_name', name: 'Mintyo' });
    expect((await prisma.userSettings.findUnique({ where: { userId: A.id } }))?.assistantName).toBeNull();
    await lembrar(A.id, 'my_name', 'Mi');
  });

  it('anotações: guarda uma vez, recusa dado sensível e nome inválido', async () => {
    expect((await lembrar(A.id, 'fact', 'O maior cliente é a Loja Bela Vista')).value).toMatchObject({ saved: 'fact', id: expect.any(String) as string });
    expect((await lembrar(A.id, 'fact', 'o maior cliente é a loja bela vista.')).value).toEqual({ saved: 'fact', alreadyKnown: true });
    expect((await lembrar(A.id, 'fact', 'Meu CPF é 123.456.789-09')).value).toEqual({ error: 'Não guardo documentos, cartões nem senhas' });
    expect((await lembrar(A.id, 'my_name', '<script>')).value).toMatchObject({ error: expect.any(String) as string });
    expect(await prisma.assistantMemory.count({ where: { userId: A.id } })).toBe(1);
  });

  it('cada um só vê e só apaga a própria memória', async () => {
    await lembrar(B.id, 'fact', 'Trabalha só de segunda a sexta');
    const daB = await prisma.assistantMemory.findFirstOrThrow({ where: { userId: B.id } });

    const minha = (await request(app.getHttpServer()).get('/api/v1/assistant/memory').expect(200)).body as { memories: { content: string }[] };
    expect(minha.memories.map((m) => m.content)).toEqual(['O maior cliente é a Loja Bela Vista']);

    // A pede para apagar a anotação do B: não existe para ela
    await request(app.getHttpServer()).delete(`/api/v1/assistant/memory/${daB.id}`).expect(404);
    expect((await tools.run(A.id, { name: 'forget', args: { id: daB.id } })).value).toEqual({ error: 'Anotação não encontrada' });
    expect(await prisma.assistantMemory.count({ where: { userId: B.id } })).toBe(1);
  });

  it('apagar uma e apagar tudo', async () => {
    const minha = await prisma.assistantMemory.findFirstOrThrow({ where: { userId: A.id } });
    await request(app.getHttpServer()).delete(`/api/v1/assistant/memory/${minha.id}`).expect(204);
    await lembrar(A.id, 'fact', 'Prefere respostas curtas');

    await request(app.getHttpServer()).delete('/api/v1/assistant/memory').expect(204);
    const depois = (await request(app.getHttpServer()).get('/api/v1/assistant/memory').expect(200)).body as Record<string, unknown>;
    // O apelido continua (é da conta); o nome dado à IA e as anotações saem
    expect(depois).toEqual({ name: 'Gabi', assistantName: null, memories: [] });
    expect(await prisma.assistantMemory.count({ where: { userId: B.id } })).toBe(1);
  });
});
