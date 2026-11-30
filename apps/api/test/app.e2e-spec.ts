import type { Server } from 'node:http';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ErrorResponse } from '../src/common/filters/http-exception.filter.js';
import { ORIGEM_LIBERADA, carregarApp } from './support/app.js';

// A Gabi do seed (npm run db:seed)
const GABI_ID = '0193a5b0-0000-7000-8000-000000000001';
const MODO_DEV = { NODE_ENV: 'test', AUTH_MODE: 'dev', DEV_USER_ID: GABI_ID, CORS_ORIGINS: ORIGEM_LIBERADA };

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
    expect(resposta.body).toEqual({ id: GABI_ID, email: 'teste@mintyo.dev', firstName: 'Gabrielly', lastName: 'Leite' });
  });

  it('conecta ao banco na subida', async () => {
    const { PrismaService } = await import('../src/prisma/prisma.service.js');
    await expect(app.get(PrismaService).$queryRaw`SELECT 1 AS ok`).resolves.toEqual([{ ok: 1 }]);
  });

  it('documenta as rotas no Swagger', async () => {
    const resposta = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    const rotas = Object.keys((resposta.body as { paths: Record<string, unknown> }).paths);
    expect(rotas).toEqual(expect.arrayContaining(['/api/v1/dashboard/overview', '/api/v1/transactions', '/api/v1/transactions/{id}']));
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
    app = await carregarApp({ ...MODO_DEV, AUTH_MODE: 'jwt', JWT_SECRET: 'segredo-de-teste-com-mais-de-32-caracteres!!' });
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
