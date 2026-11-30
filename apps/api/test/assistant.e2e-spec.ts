import type { Server } from 'node:http';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ORIGEM_LIBERADA, carregarApp } from './support/app.js';

const GABI_ID = '0193a5b0-0000-7000-8000-000000000001';
const BRUNO_ID = '0193a5b0-0000-7000-8000-000000000002';
const MODO_DEV = { NODE_ENV: 'test', AUTH_MODE: 'dev', DEV_USER_ID: GABI_ID, CORS_ORIGINS: ORIGEM_LIBERADA, AI_PROVIDER: 'none' };

describe('Assistente (e2e)', () => {
  let app: INestApplication<Server>;
  let tools: import('../src/modules/assistant/assistant.tools.js').AssistantTools;

  beforeAll(async () => {
    app = await carregarApp(MODO_DEV);
    const { AssistantTools } = await import('../src/modules/assistant/assistant.tools.js');
    tools = app.get(AssistantTools);
  });

  afterAll(() => app.close());

  it('desligado: status diz e a conversa responde 503', async () => {
    // O nome dado à IA depende das conversas da conta de teste: o e2e da memória cobre esse campo
    const status = (await request(app.getHttpServer()).get('/api/v1/assistant/status').expect(200)).body as Record<string, unknown>;
    expect(status).toMatchObject({ enabled: false, voice: false, fillers: [], name: 'Gabi' });
    await request(app.getHttpServer()).post('/api/v1/assistant/speech').send({ text: 'Oi' }).expect(503);
    await request(app.getHttpServer())
      .post('/api/v1/assistant/chat')
      .send({ messages: [{ role: 'user', text: 'Oi' }] })
      .expect(503);
  });

  it.each([
    ['sem mensagens', { messages: [] }],
    ['última mensagem do assistente', { messages: [{ role: 'assistant', text: 'Oi' }] }],
    ['mensagem longa demais', { messages: [{ role: 'user', text: 'a'.repeat(2001) }] }],
    ['tela desconhecida', { messages: [{ role: 'user', text: 'Oi' }], page: 'admin' }],
  ])('recusa %s com 400', async (_caso, corpo) => {
    await request(app.getHttpServer()).post('/api/v1/assistant/chat').send(corpo).expect(400);
  });

  it('fala longa demais é recusada com 400', async () => {
    await request(app.getHttpServer()).post('/api/v1/assistant/speech').send({ text: 'a'.repeat(601) }).expect(400);
  });

  it('as ferramentas só enxergam os dados de quem pergunta', async () => {
    const daGabi = (await tools.run(GABI_ID, { name: 'list_transactions', args: {} })).value as { count: number; items: unknown[] };
    const doBruno = (await tools.run(BRUNO_ID, { name: 'list_transactions', args: {} })).value as { count: number };
    const { PrismaService } = await import('../src/prisma/prisma.service.js');
    const prisma = app.get(PrismaService);

    expect(daGabi.count).toBe(await prisma.transaction.count({ where: { userId: GABI_ID, deletedAt: null } }));
    expect(doBruno.count).toBe(await prisma.transaction.count({ where: { userId: BRUNO_ID, deletedAt: null } }));
    expect(daGabi.items.length).toBeLessThanOrEqual(30);
  });

  it('a IA não troca de usuário mandando userId nos parâmetros', async () => {
    const comTruque = (await tools.run(GABI_ID, { name: 'list_transactions', args: { userId: BRUNO_ID } })).value as { count: number };
    const normal = (await tools.run(GABI_ID, { name: 'list_transactions', args: {} })).value as { count: number };
    expect(comTruque.count).toBe(normal.count);
  });

  it('busca por categoria, em reais', async () => {
    const { value } = await tools.run(GABI_ID, { name: 'list_transactions', args: { type: 'EXPENSE', search: 'xyz-que-nao-existe' } });
    expect(value).toMatchObject({ count: 0, items: [] });
    const { value: geral } = await tools.run(GABI_ID, { name: 'get_overview', args: {} });
    expect(typeof (geral as { balance: number }).balance).toBe('number');
  });

  it('propor lançamento só monta o rascunho: nada é gravado', async () => {
    const { PrismaService } = await import('../src/prisma/prisma.service.js');
    const prisma = app.get(PrismaService);
    const antes = await prisma.transaction.count({ where: { userId: GABI_ID } });

    const saida = await tools.run(GABI_ID, { name: 'propose_transaction', args: { type: 'EXPENSE', amount: 120.5, category: '  Energia  ', date: '2026-12-10' } });

    expect(saida.action).toMatchObject({
      type: 'confirm_transaction',
      draft: { type: 'EXPENSE', amountCents: 12050, category: 'Energia', date: '2026-12-10', status: 'PENDING' },
    });
    expect(await prisma.transaction.count({ where: { userId: GABI_ID } })).toBe(antes);
  });

  it.each([
    [{ type: 'EXPENSE', amount: -5, category: 'Luz' }, 'Valor inválido'],
    [{ type: 'EXPENSE', amount: 0.001, category: 'Luz' }, 'Valor inválido'],
    [{ type: 'GIFT', amount: 5, category: 'Luz' }, 'Tipo inválido'],
    [{ type: 'EXPENSE', amount: 5, category: 'Luz', date: '2026-02-30' }, 'Data inválida, use AAAA-MM-DD'],
  ])('recusa rascunho inválido %j', async (args, erro) => {
    const saida = await tools.run(GABI_ID, { name: 'propose_transaction', args });
    expect(saida).toEqual({ value: { error: erro } });
  });

  it('abrir tela só aceita as telas conhecidas', async () => {
    expect((await tools.run(GABI_ID, { name: 'open_page', args: { page: 'forecast' } })).action).toEqual({ type: 'navigate', page: 'forecast', steps: [] });
    const comPassos = await tools.run(GABI_ID, {
      name: 'open_page',
      args: { page: 'forecast', steps: ['forecast.horizon-60', 'overview.balance', 'forecast.horizon-60', 'nada', 'forecast.upcoming'] },
    });
    expect(comPassos.action).toEqual({ type: 'navigate', page: 'forecast', steps: ['forecast.horizon-60', 'forecast.upcoming'] });
    expect((await tools.run(GABI_ID, { name: 'open_page', args: { page: '../admin' } })).action).toBeUndefined();
  });

  it('cards na tela: só os tipos conhecidos, sem repetir, com os números da API', async () => {
    const saida = await tools.run(GABI_ID, { name: 'show_cards', args: { cards: ['balance', 'inventado', 'pending', 'balance'] } });
    const geral = (await request(app.getHttpServer()).get('/api/v1/dashboard/overview').expect(200)).body as { balance: number };
    expect(saida.action).toMatchObject({ type: 'show', cards: [{ kind: 'balance', balance: geral.balance }, { kind: 'pending' }] });
    // Para a IA, em reais
    expect(saida.value).toMatchObject({ shown: ['balance', 'pending'], onScreen: [{ balance: geral.balance / 100 }, {}] });
    expect(await tools.run(GABI_ID, { name: 'show_cards', args: { cards: ['nada'] } })).toMatchObject({ value: { error: expect.any(String) as string } });
  });
});
