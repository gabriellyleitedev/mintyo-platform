import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { ORIGEM_LIBERADA, carregarApp } from './support/app.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const sufixo = randomUUID().slice(0, 8);
const ana = { id: randomUUID(), email: `bulk-a-${sufixo}@teste.dev` };
const bruno = { id: randomUUID(), email: `bulk-b-${sufixo}@teste.dev` };
const conta: Record<string, string> = {};
let app: INestApplication<Server>;
const http = () => request(app.getHttpServer());

async function lancar(userId: string, categoria: string, externalId: string | null = null) {
  const normalizedName = categoria.toLowerCase();
  const { id: categoryId } = await prisma.category.upsert({
    where: { userId_type_normalizedName: { userId, type: 'EXPENSE', normalizedName } },
    create: { userId, type: 'EXPENSE', name: categoria, normalizedName },
    update: {},
  });
  const criado = await prisma.transaction.create({
    data: { userId, type: 'EXPENSE', status: 'COMPLETED', amountCents: 100n, date: new Date('2026-12-01'), paymentMethod: 'PIX', accountId: conta[userId], categoryId, externalId },
  });
  return criado.id;
}

const categoriasDe = async (userId: string) =>
  (await prisma.transaction.findMany({ where: { userId, deletedAt: null }, include: { category: true }, orderBy: { id: 'asc' } })).map((t) => t.category.name);

beforeAll(async () => {
  for (const { id, email } of [ana, bruno]) {
    await prisma.user.create({ data: { id, email, passwordHash: '!', firstName: 'Teste', lastName: 'Massa' } });
    conta[id] = (await prisma.account.create({ data: { userId: id, name: 'Itaú', normalizedName: 'itau' } })).id;
  }
  app = await carregarApp({ NODE_ENV: 'test', AUTH_MODE: 'dev', DEV_USER_ID: ana.id, CORS_ORIGINS: ORIGEM_LIBERADA });
});

beforeEach(async () => {
  await prisma.transaction.deleteMany({ where: { userId: { in: [ana.id, bruno.id] } } });
  await prisma.category.deleteMany({ where: { userId: { in: [ana.id, bruno.id] } } });
});

afterAll(async () => {
  await app?.close();
  await prisma.transaction.deleteMany({ where: { userId: { in: [ana.id, bruno.id] } } });
  await prisma.user.deleteMany({ where: { id: { in: [ana.id, bruno.id] } } });
  await prisma.$disconnect();
});

describe('Renomear categoria', () => {
  it('24. numa aba antiga, renomear não apaga o que foi importado em outra', async () => {
    await lancar(ana.id, 'Luz');
    await lancar(ana.id, 'Outros', 'ofx:novo');
    await http().post('/api/v1/categories/rename').send({ type: 'EXPENSE', from: 'Luz', to: 'Energia' }).expect(200);
    expect(await categoriasDe(ana.id)).toEqual(['Energia', 'Outros']);
  });

  it('juntar e desfazer devolve só o que tinha mudado', async () => {
    const daLuz = await lancar(ana.id, 'Luz');
    await lancar(ana.id, 'Casa');
    const juntou = await http().post('/api/v1/categories/rename').send({ type: 'EXPENSE', from: 'Luz', to: 'Casa' }).expect(200);
    expect(juntou.body).toEqual({ ids: [daLuz] });
    expect(await categoriasDe(ana.id)).toEqual(['Casa', 'Casa']);
    await http().post('/api/v1/categories/rename').send({ type: 'EXPENSE', from: 'Casa', to: 'Luz', ids: [daLuz] }).expect(200);
    expect(await categoriasDe(ana.id)).toEqual(['Luz', 'Casa']);
  });

  it('não alcança a categoria de outra pessoa', async () => {
    await lancar(bruno.id, 'Luz');
    await http().post('/api/v1/categories/rename').send({ type: 'EXPENSE', from: 'Luz', to: 'Energia' }).expect(404);
    expect(await categoriasDe(bruno.id)).toEqual(['Luz']);
  });
});

describe('Apagar todos', () => {
  it('é recuperável, e o desfazer não perde o que entrou depois', async () => {
    await lancar(ana.id, 'Luz', 'ofx:1');
    await lancar(bruno.id, 'Luz');
    const { ids } = (await http().delete('/api/v1/transactions').expect(200)).body as { ids: string[] };
    await lancar(ana.id, 'Depois');
    await http().post('/api/v1/transactions/restore').send({ ids }).expect(200);

    expect(await categoriasDe(ana.id)).toEqual(['Luz', 'Depois']);
    expect(await categoriasDe(bruno.id)).toEqual(['Luz']);
    expect(await prisma.transaction.count({ where: { userId: ana.id, externalId: 'ofx:1' } })).toBe(1);
  });

  it('restaurar não alcança lançamento de outra pessoa', async () => {
    const id = await lancar(bruno.id, 'Luz');
    await prisma.transaction.update({ where: { id }, data: { deletedAt: new Date() } });
    expect((await http().post('/api/v1/transactions/restore').send({ ids: [id] }).expect(200)).body).toEqual({ total: 0 });
  });

  it('sem volta só quando pedido, e só os da própria pessoa', async () => {
    await lancar(ana.id, 'Luz');
    await lancar(bruno.id, 'Luz');
    await http().delete('/api/v1/transactions').query({ permanent: 'true' }).expect(200);
    expect(await prisma.transaction.count({ where: { userId: ana.id } })).toBe(0);
    expect(await prisma.transaction.count({ where: { userId: bruno.id } })).toBe(1);
  });
});
