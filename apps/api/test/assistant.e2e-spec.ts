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

  it('voz ao vivo desligada: status diz, chave e ferramentas respondem 503, ferramenta desconhecida 400', async () => {
    const status = (await request(app.getHttpServer()).get('/api/v1/assistant/status').expect(200)).body as Record<string, unknown>;
    expect(status.live).toBe(false);
    await request(app.getHttpServer()).post('/api/v1/assistant/live').send({}).expect(503);
    await request(app.getHttpServer()).post('/api/v1/assistant/tool').send({ name: 'get_overview' }).expect(503);
    await request(app.getHttpServer()).post('/api/v1/assistant/tool').send({ name: 'apagar_tudo' }).expect(400);
  });

  it('a troca da voz ao vivo entra no histórico da pessoa, nunca na conversa de outra', async () => {
    const { PrismaService } = await import('../src/prisma/prisma.service.js');
    const prisma = app.get(PrismaService);
    const salva = (await request(app.getHttpServer()).post('/api/v1/assistant/turn').send({ question: 'Qual meu saldo?', reply: 'R$ 10,00.' }).expect(200)).body as { conversationId: string };
    expect(await prisma.conversation.findUniqueOrThrow({ where: { id: salva.conversationId } })).toMatchObject({ userId: GABI_ID });

    const doBruno = await prisma.conversation.create({ data: { userId: BRUNO_ID, title: 'do Bruno' } });
    await request(app.getHttpServer()).post('/api/v1/assistant/turn').send({ conversationId: doBruno.id, question: 'Oi', reply: 'Oi' }).expect(404);
    await prisma.conversation.deleteMany({ where: { id: { in: [salva.conversationId, doBruno.id] } } });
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

  describe('contas: pagar, adiar e cobrar', () => {
    const criadas: string[] = [];
    const prisma = async () => {
      const { PrismaService } = await import('../src/prisma/prisma.service.js');
      return app.get(PrismaService);
    };
    // Cada teste cria as contas de que precisa, no banco e na categoria da própria pessoa
    const criar = async (userId: string, type: 'INCOME' | 'EXPENSE', status: 'PENDING' | 'COMPLETED' = 'PENDING') => {
      const db = await prisma();
      const account = await db.account.findFirstOrThrow({ where: { userId } });
      const category = await db.category.findFirstOrThrow({ where: { userId, type } });
      const t = await db.transaction.create({
        data: { userId, type, status, amountCents: 720000n, date: new Date('2026-12-10'), paymentMethod: 'PIX', accountId: account.id, categoryId: category.id, description: 'Consultoria' },
      });
      criadas.push(t.id);
      return t;
    };

    afterAll(async () => {
      await (await prisma()).transaction.deleteMany({ where: { id: { in: criadas } } });
    });

    it('só prepara: a conta continua pendente e com o mesmo vencimento', async () => {
      const conta = await criar(GABI_ID, 'EXPENSE');
      const pagar = await tools.run(GABI_ID, { name: 'settle_bill', args: { id: conta.id } });
      const adiar = await tools.run(GABI_ID, { name: 'reschedule_bill', args: { id: conta.id, date: '2026-12-31' } });

      expect(pagar.action).toMatchObject({ type: 'confirm_settle', bill: { id: conta.id, amountCents: 720000, date: '2026-12-10' } });
      expect(adiar.action).toMatchObject({ type: 'confirm_reschedule', bill: { id: conta.id }, date: '2026-12-31' });
      expect(await (await prisma()).transaction.findUnique({ where: { id: conta.id } })).toMatchObject({ status: 'PENDING', date: conta.date });
    });

    it('não enxerga a conta de outra pessoa', async () => {
      const doBruno = await criar(BRUNO_ID, 'INCOME');
      for (const name of ['settle_bill', 'reschedule_bill', 'charge_message']) {
        expect(await tools.run(GABI_ID, { name, args: { id: doBruno.id, date: '2026-12-31' } })).toEqual({ value: { error: 'Conta não encontrada' } });
      }
      expect(await tools.run(GABI_ID, { name: 'settle_bill', args: { id: 'nao-e-uuid' } })).toEqual({ value: { error: 'Conta não encontrada' } });
    });

    it('recusa conta já paga e cobrança de saída', async () => {
      const paga = await criar(GABI_ID, 'EXPENSE', 'COMPLETED');
      expect(await tools.run(GABI_ID, { name: 'settle_bill', args: { id: paga.id } })).toEqual({ value: { error: 'Essa conta já foi paga' } });
      const saida = await criar(GABI_ID, 'EXPENSE');
      expect(await tools.run(GABI_ID, { name: 'charge_message', args: { id: saida.id } })).toEqual({ value: { error: 'Só dá para cobrar uma entrada a receber' } });
    });

    it('cobrança: mensagem com o valor e a descrição da conta', async () => {
      const entrada = await criar(GABI_ID, 'INCOME');
      const saida = await tools.run(GABI_ID, { name: 'charge_message', args: { id: entrada.id } });
      expect(saida.action).toMatchObject({ type: 'charge_message', bill: { id: entrada.id } });
      expect((saida.action as { message: string }).message).toContain('R$ 7.200,00 referente a Consultoria');
    });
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
