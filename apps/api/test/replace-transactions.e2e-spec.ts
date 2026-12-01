import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaClient } from '../src/generated/prisma/client.js';
import type { TransactionPage } from '../src/modules/transactions/transactions.service.js';
import { ORIGEM_LIBERADA, carregarApp } from './support/app.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const URL = '/api/v1/transactions';

const sufixo = randomUUID().slice(0, 8);
const A = { id: randomUUID(), email: `a-${sufixo}@teste.dev` };
const B = { id: randomUUID(), email: `b-${sufixo}@teste.dev` };

let app: INestApplication<Server>;
let http: ReturnType<typeof request>;
let lancamentoB: string;

const item = (dados: Record<string, unknown> = {}) => ({
  id: randomUUID(),
  type: 'EXPENSE',
  status: 'COMPLETED',
  amountCents: 1000,
  date: '2099-05-10',
  paymentMethod: 'PIX',
  accountName: 'Nubank PJ',
  categoryName: 'Aluguel',
  ...dados,
});

const trocar = (items: unknown[]) => http.put(URL).send({ items });
const ativos = async () => ((await http.get(URL).query({ pageSize: 100 }).expect(200)).body as TransactionPage).items;

beforeAll(async () => {
  for (const u of [A, B]) await prisma.user.create({ data: { ...u, passwordHash: '!', firstName: 'Teste', lastName: 'Troca' } });
  const conta = await prisma.account.create({ data: { userId: B.id, name: 'Itaú', normalizedName: 'itau' } });
  const cat = await prisma.category.create({ data: { userId: B.id, type: 'EXPENSE', name: 'Luz', normalizedName: 'luz' } });
  lancamentoB = (
    await prisma.transaction.create({
      data: { userId: B.id, type: 'EXPENSE', status: 'COMPLETED', amountCents: 500n, date: new Date('2099-05-01'), paymentMethod: 'PIX', accountId: conta.id, categoryId: cat.id },
    })
  ).id;
  app = await carregarApp({ NODE_ENV: 'test', AUTH_MODE: 'dev', DEV_USER_ID: A.id, CORS_ORIGINS: ORIGEM_LIBERADA });
  http = request(app.getHttpServer());
});

beforeEach(async () => {
  await prisma.transaction.deleteMany({ where: { userId: A.id } });
});

afterAll(async () => {
  await app?.close();
  await prisma.transaction.deleteMany({ where: { userId: { in: [A.id, B.id] } } });
  await prisma.user.deleteMany({ where: { id: { in: [A.id, B.id] } } });
  await prisma.$disconnect();
});

describe('PUT /transactions', () => {
  it('cria a lista com bancos e categorias pelo nome', async () => {
    await trocar([item({ amountCents: 100 }), item({ type: 'INCOME', categoryName: 'Vendas', accountName: 'Espécie', accountKind: 'CASH', paymentMethod: 'CASH' })]).expect(200, { total: 2 });
    const lista = await ativos();
    expect(lista.map((t) => t.category.name).sort()).toEqual(['Aluguel', 'Vendas']);
    expect(await prisma.account.findFirst({ where: { userId: A.id, name: 'Espécie' } })).toMatchObject({ kind: 'CASH' });
  });

  it('guarda descrição e contato pelo nome; contato sem lançamento sai', async () => {
    const venda = item({ type: 'INCOME', categoryName: 'Vendas', description: 'Pedido 12', contactName: 'Loja Bela Vista' });
    const compra = item({ contactName: 'loja bela VISTA' });
    await trocar([venda, compra]).expect(200);
    const lista = await ativos();
    expect(lista.find((t) => t.id === venda.id)).toMatchObject({ description: 'Pedido 12', contact: { name: 'Loja Bela Vista' } });
    expect(new Set(lista.map((t) => t.contact?.id)).size).toBe(1);

    await trocar([{ ...venda, contactName: undefined }, { ...compra, contactName: undefined }]).expect(200);
    expect((await ativos()).find((t) => t.id === venda.id)).toMatchObject({ description: 'Pedido 12', contact: null });
    expect(await prisma.contact.count({ where: { userId: A.id } })).toBe(0);
  });

  it('renomear categoria: só os lançamentos dela mudam e o nome antigo some', async () => {
    const aluguel = item();
    const luz = item({ categoryName: 'Luz' });
    await trocar([aluguel, luz]).expect(200);
    const antesLuz = await prisma.transaction.findUniqueOrThrow({ where: { id: luz.id } });

    await trocar([{ ...aluguel, categoryName: 'Aluguel da sala' }, luz]).expect(200);

    expect((await ativos()).find((t) => t.id === aluguel.id)?.category.name).toBe('Aluguel da sala');
    expect((await prisma.transaction.findUniqueOrThrow({ where: { id: luz.id } })).updatedAt).toEqual(antesLuz.updatedAt);
    expect(await prisma.category.count({ where: { userId: A.id, name: 'Aluguel' } })).toBe(0);
  });

  it('juntar categorias: dois nomes viram um só', async () => {
    await trocar([item({ categoryName: 'Internet' }), item({ categoryName: 'internet ' }), item({ categoryName: 'Net' })]).expect(200);
    const lista = await ativos();
    const juntos = lista.map((t) => ({ ...t, categoryName: t.category.name === 'Net' ? 'Internet' : t.category.name }));
    await trocar(juntos.map((t) => item({ id: t.id, categoryName: t.categoryName }))).expect(200);
    expect(new Set((await ativos()).map((t) => t.category.id)).size).toBe(1);
  });

  it('apagar todos tira do banco de vez; desfazer traz os mesmos ids', async () => {
    const lista = [item(), item({ amountCents: 2000 })];
    await trocar(lista).expect(200);
    await trocar([]).expect(200, { total: 0 });
    expect(await ativos()).toHaveLength(0);
    expect(await prisma.transaction.count({ where: { userId: A.id } })).toBe(0);

    await trocar(lista).expect(200);
    expect((await ativos()).map((t) => t.id).sort()).toEqual(lista.map((l) => l.id).sort());
  });

  it('NÃO aceita id de lançamento do outro usuário: 409 e nada muda', async () => {
    const meu = item();
    await trocar([meu]).expect(200);
    await trocar([item({ id: lancamentoB, amountCents: 1 })]).expect(409);
    expect((await ativos()).map((t) => t.id)).toEqual([meu.id]);
    expect(await prisma.transaction.findUniqueOrThrow({ where: { id: lancamentoB } })).toMatchObject({ amountCents: 500n, deletedAt: null, userId: B.id });
  });

  it('nunca apaga os lançamentos do outro usuário', async () => {
    await trocar([]).expect(200);
    expect(await prisma.transaction.findUniqueOrThrow({ where: { id: lancamentoB } })).toMatchObject({ deletedAt: null });
  });

  it.each([
    ['ids repetidos', () => { const i = item(); return [i, i]; }],
    ['valor zero', () => [item({ amountCents: 0 })]],
    ['sem categoria', () => [item({ categoryName: '  ' })]],
    ['campo a mais', () => [item({ userId: B.id })]],
  ])('recusa %s com 400', async (_caso, montar) => {
    await trocar(montar()).expect(400);
  });

  it('aguenta 5 mil lançamentos de uma vez (corpo acima de 1 MB)', async () => {
    const muitos = Array.from({ length: 5000 }, (_, i) => item({ amountCents: i + 1, date: `2099-${String((i % 12) + 1).padStart(2, '0')}-10` }));
    await trocar(muitos).expect(200, { total: 5000 });
    expect(await prisma.transaction.count({ where: { userId: A.id, deletedAt: null } })).toBe(5000);
  }, 60_000);
});
