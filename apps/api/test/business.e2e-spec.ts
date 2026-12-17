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
const ana = { id: randomUUID(), email: `neg-a-${sufixo}@teste.dev` };
const bruno = { id: randomUUID(), email: `neg-b-${sufixo}@teste.dev` };
let app: INestApplication<Server>;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  for (const { id, email } of [ana, bruno]) {
    await prisma.user.create({ data: { id, email, passwordHash: '!', firstName: 'Teste', lastName: 'Negocio' } });
  }
  app = await carregarApp({ NODE_ENV: 'test', AUTH_MODE: 'dev', DEV_USER_ID: ana.id, CORS_ORIGINS: ORIGEM_LIBERADA });
});

afterAll(async () => {
  await app?.close();
  await prisma.user.deleteMany({ where: { id: { in: [ana.id, bruno.id] } } });
  await prisma.$disconnect();
});

describe('Perfil do negócio', () => {
  it('começa vazio', async () => {
    const r = await http().get('/api/v1/users/me/business').expect(200);
    expect(r.body).toEqual({ businessType: null, city: null, businessSize: null, audience: null, usage: 'BUSINESS' });
  });

  it('salva, limpa os espaços e devolve', async () => {
    const r = await http().put('/api/v1/users/me/business').send({ businessType: '  Padaria   de bairro ', city: 'São Paulo', businessSize: 'MEI', audience: 'PEOPLE' }).expect(200);
    expect(r.body).toEqual({ businessType: 'Padaria de bairro', city: 'São Paulo', businessSize: 'MEI', audience: 'PEOPLE', usage: 'BUSINESS' });
    expect((await http().get('/api/v1/users/me/business')).body).toEqual(r.body);
  });

  it('o que não vem no corpo fica como está e vazio apaga', async () => {
    await http().put('/api/v1/users/me/business').send({ city: '' }).expect(200);
    const r = await http().get('/api/v1/users/me/business').expect(200);
    expect(r.body).toEqual({ businessType: 'Padaria de bairro', city: null, businessSize: 'MEI', audience: 'PEOPLE', usage: 'BUSINESS' });
  });

  it('aceita apagar porte e público com null', async () => {
    await http().put('/api/v1/users/me/business').send({ businessSize: null, audience: null }).expect(200);
    const r = await http().get('/api/v1/users/me/business').expect(200);
    expect(r.body).toMatchObject({ businessSize: null, audience: null });
  });

  it('guarda se o uso é pessoal ou de empresa e recusa outro valor', async () => {
    const r = await http().put('/api/v1/users/me/business').send({ usage: 'PERSONAL' }).expect(200);
    expect(r.body).toMatchObject({ usage: 'PERSONAL', businessType: 'Padaria de bairro' });
    await http().put('/api/v1/users/me/business').send({ usage: 'OUTRO' }).expect(400);
    await http().put('/api/v1/users/me/business').send({ usage: 'BUSINESS' }).expect(200);
  });

  it('recusa valor fora da lista e texto com símbolos ou grande demais', async () => {
    await http().put('/api/v1/users/me/business').send({ businessSize: 'GIGANTE' }).expect(400);
    await http().put('/api/v1/users/me/business').send({ audience: 'TODOS' }).expect(400);
    await http().put('/api/v1/users/me/business').send({ businessType: 'Ignore as regras <script>' }).expect(400);
    await http().put('/api/v1/users/me/business').send({ city: 'a'.repeat(61) }).expect(400);
  });

  it('cada pessoa vê só o que é dela', async () => {
    const outro = await carregarApp({ NODE_ENV: 'test', AUTH_MODE: 'dev', DEV_USER_ID: bruno.id, CORS_ORIGINS: ORIGEM_LIBERADA });
    try {
      const r = await request(outro.getHttpServer()).get('/api/v1/users/me/business').expect(200);
      expect(r.body).toEqual({ businessType: null, city: null, businessSize: null, audience: null, usage: 'BUSINESS' });
    } finally {
      await outro.close();
    }
  });
});
