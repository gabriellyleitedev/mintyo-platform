import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { ORIGEM_LIBERADA, carregarApp } from './support/app.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const sufixo = randomUUID().slice(0, 8);
const A = { id: randomUUID(), email: `a-${sufixo}@teste.dev` };
const B = { id: randomUUID(), email: `b-${sufixo}@teste.dev` };

let app: INestApplication<Server>;
let http: ReturnType<typeof request>;

beforeAll(async () => {
  for (const u of [A, B]) {
    await prisma.user.create({ data: { ...u, passwordHash: '!', firstName: 'Teste', lastName: 'Cadastros' } });
  }
  // O B já tem um banco e uma categoria com os mesmos nomes que a A vai usar
  await prisma.account.create({ data: { userId: B.id, name: 'Nubank PJ', normalizedName: 'nubank pj' } });
  await prisma.category.create({ data: { userId: B.id, type: 'EXPENSE', name: 'Aluguel', normalizedName: 'aluguel' } });

  app = await carregarApp({ NODE_ENV: 'test', AUTH_MODE: 'dev', DEV_USER_ID: A.id, CORS_ORIGINS: ORIGEM_LIBERADA });
  http = request(app.getHttpServer());
});

afterAll(async () => {
  await app?.close();
  await prisma.user.deleteMany({ where: { id: { in: [A.id, B.id] } } });
  await prisma.$disconnect();
});

describe('/accounts', () => {
  it('cria o banco e devolve o mesmo quando o nome se repete com outra grafia', async () => {
    const criado = await http.post('/api/v1/accounts').send({ name: '  Nubank   PJ ' }).expect(200);
    expect(criado.body).toMatchObject({ name: 'Nubank PJ', kind: 'BANK' });

    const repetido = await http.post('/api/v1/accounts').send({ name: 'nubank pj' }).expect(200);
    expect(repetido.body).toEqual(criado.body);
  });

  it('aceita dinheiro em espécie', async () => {
    await http.post('/api/v1/accounts').send({ name: 'Espécie', kind: 'CASH' }).expect(200, /"kind":"CASH"/);
  });

  it('lista só os bancos do usuário, em ordem alfabética', async () => {
    const lista = (await http.get('/api/v1/accounts').expect(200)).body as { name: string }[];
    expect(lista.map((a) => a.name)).toEqual(['Espécie', 'Nubank PJ']);
  });

  it.each([['vazio', { name: '   ' }], ['longo demais', { name: 'x'.repeat(61) }], ['tipo desconhecido', { name: 'X', kind: 'CRYPTO' }]])(
    'recusa nome %s com 400',
    async (_caso, corpo) => {
      await http.post('/api/v1/accounts').send(corpo).expect(400);
    },
  );
});

describe('/categories', () => {
  it('a mesma palavra em tipos diferentes vira duas categorias; acento e caixa não duplicam', async () => {
    const saida = await http.post('/api/v1/categories').send({ type: 'EXPENSE', name: 'Aluguél' }).expect(200);
    const entrada = await http.post('/api/v1/categories').send({ type: 'INCOME', name: 'Aluguel' }).expect(200);
    const repetida = await http.post('/api/v1/categories').send({ type: 'EXPENSE', name: 'ALUGUEL' }).expect(200);

    expect(entrada.body).not.toEqual(saida.body);
    expect(repetida.body).toEqual(saida.body);
  });

  it('lista só as categorias do usuário e filtra por tipo', async () => {
    const todas = (await http.get('/api/v1/categories').expect(200)).body as { type: string }[];
    expect(todas).toHaveLength(2);
    const saidas = (await http.get('/api/v1/categories').query({ type: 'EXPENSE' }).expect(200)).body as { name: string }[];
    expect(saidas.map((c) => c.name)).toEqual(['Aluguél']);
  });

  it('não mexe nos cadastros do outro usuário', async () => {
    expect(await prisma.account.count({ where: { userId: B.id } })).toBe(1);
    expect(await prisma.category.count({ where: { userId: B.id } })).toBe(1);
  });
});
