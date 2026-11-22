import type { Server } from 'node:http';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ErrorResponse } from '../src/common/filters/http-exception.filter.js';

const ORIGEM_LIBERADA = 'http://localhost:5173';
// A Ana do seed (npm run db:seed)
const ANA_ID = '0193a5b0-0000-7000-8000-000000000001';
const MODO_DEV = { NODE_ENV: 'test', AUTH_MODE: 'dev', DEV_USER_ID: ANA_ID, CORS_ORIGINS: ORIGEM_LIBERADA };

// O ConfigModule valida o ambiente ao carregar o AppModule: o env vem antes do import.
async function carregarApp(env: Record<string, string>) {
  Object.assign(process.env, env);
  vi.resetModules();
  const modulo = await import('../src/app.module.js');
  const setup = await import('../src/app.setup.js');
  const ref = await Test.createTestingModule({ imports: [modulo.AppModule] }).compile();
  const app = setup.configureApp(ref.createNestApplication<INestApplication<Server>>());
  await app.init();
  return app;
}

describe('API (e2e)', () => {
  let app: INestApplication<Server>;

  beforeAll(async () => {
    app = await carregarApp(MODO_DEV);
  });

  afterAll(() => app.close());

  it('GET /api/v1/health responde 200', async () => {
    await request(app.getHttpServer()).get('/api/v1/health').expect(200, { status: 'ok' });
  });

  it('rota inexistente responde 404 no formato padrão', async () => {
    const resposta = await request(app.getHttpServer()).get('/api/v1/nao-existe').expect(404);
    const corpo = resposta.body as ErrorResponse;
    expect(corpo).toMatchObject({ statusCode: 404, error: 'NOT_FOUND', path: '/api/v1/nao-existe' });
    expect(typeof corpo.timestamp).toBe('string');
  });

  it('GET /api/v1/users/me devolve o usuário de teste', async () => {
    const resposta = await request(app.getHttpServer()).get('/api/v1/users/me').expect(200);
    expect(resposta.body).toEqual({ id: ANA_ID, email: 'teste@treeyo.dev', firstName: 'Ana', lastName: 'Souza' });
  });

  it('conecta ao banco na subida', async () => {
    const { PrismaService } = await import('../src/prisma/prisma.service.js');
    await expect(app.get(PrismaService).$queryRaw`SELECT 1 AS ok`).resolves.toEqual([{ ok: 1 }]);
  });

  it('envia os cabeçalhos de segurança do helmet', async () => {
    const resposta = await request(app.getHttpServer()).get('/api/v1/health');
    expect(resposta.headers['x-content-type-options']).toBe('nosniff');
    expect(resposta.headers['x-powered-by']).toBeUndefined();
  });

  it('CORS libera só as origens configuradas', async () => {
    const liberada = await request(app.getHttpServer()).get('/api/v1/health').set('Origin', ORIGEM_LIBERADA);
    expect(liberada.headers['access-control-allow-origin']).toBe(ORIGEM_LIBERADA);

    const bloqueada = await request(app.getHttpServer()).get('/api/v1/health').set('Origin', 'https://site-malicioso.com');
    expect(bloqueada.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('API com AUTH_MODE=jwt (sem login ainda)', () => {
  let app: INestApplication<Server>;

  beforeAll(async () => {
    app = await carregarApp({ ...MODO_DEV, AUTH_MODE: 'jwt' });
  });

  afterAll(() => app.close());

  it('rota protegida responde 401 no formato padrão', async () => {
    const resposta = await request(app.getHttpServer()).get('/api/v1/users/me').expect(401);
    expect(resposta.body).toMatchObject({ statusCode: 401, error: 'UNAUTHORIZED', path: '/api/v1/users/me' });
  });

  it('rota pública continua aberta', async () => {
    await request(app.getHttpServer()).get('/api/v1/health').expect(200);
  });
});

describe('Subida da API', () => {
  it('não sobe em produção com AUTH_MODE=dev', async () => {
    await expect(carregarApp({ ...MODO_DEV, NODE_ENV: 'production' })).rejects.toThrow(
      /AUTH_MODE=dev não é permitido em produção/,
    );
  });

  it('não sobe com DEV_USER_ID que não existe no banco', async () => {
    await expect(carregarApp({ ...MODO_DEV, DEV_USER_ID: '0193a5b0-0000-7000-8000-0000000000ff' })).rejects.toThrow(
      /não existe no banco/,
    );
  });
});
