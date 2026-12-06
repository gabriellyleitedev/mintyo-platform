import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { todayIn } from '../src/domain/dates.js';
import type { TodayBoard } from '../src/domain/today.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { ORIGEM_LIBERADA, carregarApp } from './support/app.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const sufixo = randomUUID().slice(0, 8);
const A = { id: randomUUID(), email: `a-${sufixo}@teste.dev` };
const B = { id: randomUUID(), email: `b-${sufixo}@teste.dev` };

let app: INestApplication<Server>;
let http: ReturnType<typeof request>;
let entradaA: string;
let entradaB: string;
const hoje = todayIn('America/Sao_Paulo');

async function criarUsuario({ id, email }: typeof A) {
  await prisma.user.create({ data: { id, email, passwordHash: '!', firstName: 'Teste', lastName: 'Hoje' } });
  const conta = await prisma.account.create({ data: { userId: id, name: 'Nubank PJ', normalizedName: 'nubank pj' } });
  const cat = await prisma.category.create({ data: { userId: id, type: 'INCOME', name: 'Vendas', normalizedName: 'vendas' } });
  const contato = await prisma.contact.create({ data: { userId: id, name: 'Loja Bela Vista', normalizedName: 'loja bela vista' } });
  const t = await prisma.transaction.create({
    data: {
      userId: id, type: 'INCOME', status: 'PENDING', amountCents: 720_000n, date: new Date('2026-01-05'),
      paymentMethod: 'PIX', accountId: conta.id, categoryId: cat.id, contactId: contato.id,
    },
  });
  return t.id;
}

beforeAll(async () => {
  entradaA = await criarUsuario(A);
  entradaB = await criarUsuario(B);
  app = await carregarApp({ NODE_ENV: 'test', AUTH_MODE: 'dev', DEV_USER_ID: A.id, CORS_ORIGINS: ORIGEM_LIBERADA });
  http = request(app.getHttpServer());
});

afterAll(async () => {
  await app?.close();
  await prisma.user.deleteMany({ where: { id: { in: [A.id, B.id] } } });
  await prisma.$disconnect();
});

const quadro = async () => (await http.get('/api/v1/dashboard/today').expect(200)).body as TodayBoard;

describe('Hoje e o dinheiro recuperado', () => {
  it('cliente atrasado aparece com o porquê e o melhor a fazer', async () => {
    const q = await quadro();
    expect(q.today).toBe(hoje);
    expect(q.actions[0]).toMatchObject({ kind: 'charge_overdue', title: 'Loja Bela Vista te deve R$ 7.200', target: 'charge', items: [{ id: entradaA }] });
    expect(q.verdict.tone).not.toBe('good');
  });

  it('NÃO registra cobrança na conta de outra pessoa', async () => {
    await http.post('/api/v1/charges').send({ transactionId: entradaB }).expect(404);
    expect(await prisma.charge.count({ where: { transactionId: entradaB } })).toBe(0);
  });

  it('cobrou, o cliente pagou: vira dinheiro recuperado do mês', async () => {
    await http.post('/api/v1/charges').send({ transactionId: entradaA }).expect(200);
    expect((await quadro()).recovered).toEqual({ month: 0, count: 0, charging: 720_000 });

    await http.patch(`/api/v1/transactions/${entradaA}`).send({ status: 'COMPLETED' }).expect(200);
    expect((await prisma.transaction.findUniqueOrThrow({ where: { id: entradaA } })).completedAt).not.toBeNull();
    expect((await quadro()).recovered).toEqual({ month: 720_000, count: 1, charging: 0 });

    // Paga não se cobra mais
    await http.post('/api/v1/charges').send({ transactionId: entradaA }).expect(404);
  });

  it('voltar a pendente apaga a data em que foi paga', async () => {
    await http.patch(`/api/v1/transactions/${entradaA}`).send({ status: 'PENDING' }).expect(200);
    expect((await prisma.transaction.findUniqueOrThrow({ where: { id: entradaA } })).completedAt).toBeNull();
  });
});
