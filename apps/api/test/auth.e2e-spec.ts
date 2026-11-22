import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { SignJWT } from 'jose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ErrorResponse } from '../src/common/filters/http-exception.filter.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import type { MailMessage } from '../src/mail/mailer.js';
import { ORIGEM_LIBERADA, carregarApp } from './support/app.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const SEGREDO = 'segredo-de-teste-com-mais-de-32-caracteres!!';
const MODO_JWT = { NODE_ENV: 'test', AUTH_MODE: 'jwt', JWT_SECRET: SEGREDO, CORS_ORIGINS: ORIGEM_LIBERADA };

const sufixo = randomUUID().slice(0, 8);
const email = `ana-${sufixo}@teste.dev`;
const SENHA = 'uma senha boa 123';

let app: INestApplication<Server>;
let http: ReturnType<typeof request>;
const enviados: MailMessage[] = [];

const cadastrar = (dados: Record<string, unknown> = {}) =>
  http.post('/api/v1/auth/register').send({ firstName: 'Ana', lastName: 'Teste', email, password: SENHA, ...dados });
const entrar = (senha = SENHA, comEmail = email) => http.post('/api/v1/auth/login').send({ email: comEmail, password: senha });
const cookieDe = (resposta: request.Response) => ([] as string[]).concat(resposta.headers['set-cookie'] ?? []).find((c) => c.startsWith('treeyo_refresh='));
const renovar = (cookie: string) => http.post('/api/v1/auth/refresh').set('Cookie', cookie.split(';')[0]);
const comToken = (token: string) => http.get('/api/v1/users/me').set('Authorization', `Bearer ${token}`);
const confirmar = (code: string, comEmail = email) => http.post('/api/v1/auth/verify-email').send({ email: comEmail, code });
const reenviar = (comEmail = email) => http.post('/api/v1/auth/resend-code').send({ email: comEmail });
const ultimoCodigo = (para = email) => enviados.findLast((m) => m.to === para)?.subject.match(/\d{6}/)?.[0];
const codigoErrado = (certo: string) => String((Number(certo) + 1) % 1_000_000).padStart(6, '0');
const usuarioDe = (comEmail: string) => prisma.user.findUniqueOrThrow({ where: { email: comEmail }, include: { emailVerification: true } });
// Simula o tempo passando sem esperar o relógio de verdade
const envelhecerCodigo = async (comEmail: string, ms: number) => {
  const { id } = await usuarioDe(comEmail);
  const atras = (data: Date) => new Date(data.getTime() - ms);
  const atual = await prisma.emailVerification.findUniqueOrThrow({ where: { userId: id } });
  await prisma.emailVerification.update({ where: { userId: id }, data: { createdAt: atras(atual.createdAt), expiresAt: atras(atual.expiresAt) } });
};

beforeAll(async () => {
  app = await carregarApp({ ...MODO_JWT, AUTH_RATE_LIMIT_PER_MINUTE: '1000' });
  http = request(app.getHttpServer());
  const { Mailer } = await import('../src/mail/mailer.js');
  vi.spyOn(app.get(Mailer), 'send').mockImplementation((mensagem) => {
    enviados.push(mensagem);
    return Promise.resolve();
  });
});

afterAll(async () => {
  await app?.close();
  await prisma.user.deleteMany({ where: { email: { endsWith: `${sufixo}@teste.dev` } } });
  await prisma.$disconnect();
});

describe('cadastro', () => {
  it('cria a conta sem confirmar, com a senha e o código guardados só como hash', async () => {
    await cadastrar().expect(201);
    const usuario = await usuarioDe(email);
    expect(usuario.passwordHash).toMatch(/^scrypt\$/);
    expect(usuario.passwordHash).not.toContain(SENHA);
    expect(usuario.emailVerifiedAt).toBeNull();
    expect(ultimoCodigo()).toMatch(/^\d{6}$/);
    expect(usuario.emailVerification?.codeHash).not.toContain(ultimoCodigo());
  });

  it('e-mail repetido (com outra caixa) recebe a mesma resposta e não duplica', async () => {
    const resposta = await cadastrar({ email: email.toUpperCase(), firstName: 'Outra' }).expect(201);
    expect(resposta.body).toEqual({ message: 'Se o e-mail puder ser usado, enviamos um código para ele.' });
    expect(await prisma.user.count({ where: { email } })).toBe(1);
  });

  it.each([
    ['senha curta', { password: '1234567' }],
    ['e-mail inválido', { email: 'nao-e-email' }],
    ['campo a mais', { emailVerifiedAt: '2026-01-01' }],
  ])('recusa %s com 400', async (_caso, dados) => {
    await cadastrar({ email: `x-${sufixo}@teste.dev`, ...dados }).expect(400);
  });
});

describe('confirmação do e-mail', () => {
  it('sem confirmar, a senha certa não entra: 403', async () => {
    const resposta = await entrar().expect(403);
    expect((resposta.body as ErrorResponse).message).toBe('Confirme seu e-mail para entrar');
  });

  it('reenviar dentro de 60 segundos não manda outro código', async () => {
    const antes = enviados.length;
    await reenviar().expect(200);
    expect(enviados.length).toBe(antes);
  });

  it('e-mail inexistente recebe a mesma resposta e nada é enviado', async () => {
    const antes = enviados.length;
    const resposta = await reenviar(`ninguem-${sufixo}@teste.dev`).expect(200);
    expect(resposta.body).toEqual({ message: 'Se o e-mail puder ser usado, enviamos um código para ele.' });
    expect(enviados.length).toBe(antes);
  });

  it.each([['5 números', '12345'], ['letras', 'abcdef']])('código com %s: 400', async (_caso, code) => {
    await confirmar(code).expect(400);
  });

  it('código vencido não confirma; pedir de novo manda um código novo', async () => {
    const antigo = ultimoCodigo()!;
    await envelhecerCodigo(email, 16 * 60_000);
    await confirmar(antigo).expect(400);
    await reenviar().expect(200);
    expect(ultimoCodigo()).toBeDefined();
    expect((await usuarioDe(email)).emailVerification?.attempts).toBe(0);
  });

  it('código certo confirma o e-mail e já entra', async () => {
    await confirmar(codigoErrado(ultimoCodigo()!)).expect(400);
    const resposta = await confirmar(ultimoCodigo()!).expect(200);
    expect(resposta.body).toMatchObject({ expiresIn: 900, user: { email } });
    expect(cookieDe(resposta)).toBeDefined();
    const usuario = await usuarioDe(email);
    expect(usuario.emailVerifiedAt).not.toBeNull();
    expect(usuario.emailVerification).toBeNull();
  });

  it('depois de confirmado, o código não serve de novo e nada é reenviado', async () => {
    await confirmar(ultimoCodigo()!).expect(400);
    const antes = enviados.length;
    await reenviar().expect(200);
    await cadastrar().expect(201);
    expect(enviados.length).toBe(antes);
  });

  it('depois de 5 tentativas erradas, nem o código certo vale', async () => {
    const outro = `tentativas-${sufixo}@teste.dev`;
    await cadastrar({ email: outro }).expect(201);
    const certo = ultimoCodigo(outro)!;
    for (let i = 0; i < 5; i++) await confirmar(codigoErrado(certo), outro).expect(400);
    await confirmar(certo, outro).expect(400);
    expect((await usuarioDe(outro)).emailVerifiedAt).toBeNull();
  });

  it('o código de uma conta não confirma outra', async () => {
    const primeira = `primeira-${sufixo}@teste.dev`;
    const segunda = `segunda-${sufixo}@teste.dev`;
    await cadastrar({ email: primeira }).expect(201);
    await cadastrar({ email: segunda }).expect(201);
    await confirmar(ultimoCodigo(primeira)!, segunda).expect(400);
    expect((await usuarioDe(segunda)).emailVerifiedAt).toBeNull();
  });
});

describe('login', () => {
  it('senha errada e e-mail inexistente dão a mesma resposta', async () => {
    const errada = await entrar('senha errada').expect(401);
    const inexistente = await entrar(SENHA, `ninguem-${sufixo}@teste.dev`).expect(401);
    expect((errada.body as ErrorResponse).message).toBe('E-mail ou senha incorretos');
    expect((inexistente.body as ErrorResponse).message).toBe((errada.body as ErrorResponse).message);
  });

  it('entra, devolve o token de acesso e põe o refresh token num cookie protegido', async () => {
    const resposta = await entrar().expect(200);
    expect(resposta.body).toMatchObject({ expiresIn: 900, user: { email, firstName: 'Ana' } });
    expect(resposta.body).not.toHaveProperty('refreshToken');
    const cookie = cookieDe(resposta)!;
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\/api\/v1\/auth/);
  });
});

describe('rotas protegidas com o token de acesso', () => {
  it('com token: entra como o próprio usuário e só vê os próprios dados', async () => {
    const { accessToken } = (await entrar().expect(200)).body as { accessToken: string };
    await comToken(accessToken).expect(200).expect((r) => expect((r.body as { email: string }).email).toBe(email));
    const lista = await http.get('/api/v1/transactions').set('Authorization', `Bearer ${accessToken}`).expect(200);
    expect(lista.body).toMatchObject({ total: 0 });
  });

  it('sem token, token adulterado ou assinado com outra chave: 401', async () => {
    const { accessToken } = (await entrar().expect(200)).body as { accessToken: string };
    await http.get('/api/v1/users/me').expect(401);
    await comToken(`${accessToken.slice(0, -2)}xx`).expect(401);
    const falso = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(randomUUID()).setIssuer('treeyo')
      .setAudience('treeyo-api').setExpirationTime('15m').sign(new TextEncoder().encode('outra-chave-qualquer-com-32-caracteres!!'));
    await comToken(falso).expect(401);
  });

  it('token vencido: 401', async () => {
    const usuario = await prisma.user.findUniqueOrThrow({ where: { email } });
    const vencido = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(usuario.id).setIssuer('treeyo')
      .setAudience('treeyo-api').setIssuedAt(Math.floor(Date.now() / 1000) - 3600).setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(new TextEncoder().encode(SEGREDO));
    await comToken(vencido).expect(401);
  });
});

describe('refresh e sair', () => {
  it('troca o refresh token a cada uso e o novo token de acesso funciona', async () => {
    const primeiro = cookieDe(await entrar().expect(200))!;
    const resposta = await renovar(primeiro).expect(200);
    const segundo = cookieDe(resposta)!;
    expect(segundo.split(';')[0]).not.toBe(primeiro.split(';')[0]);
    await comToken((resposta.body as { accessToken: string }).accessToken).expect(200);
  });

  it('reusar um refresh token já trocado derruba o login inteiro (sinal de roubo)', async () => {
    const primeiro = cookieDe(await entrar().expect(200))!;
    const segundo = cookieDe(await renovar(primeiro).expect(200))!;
    await renovar(primeiro).expect(401);
    await renovar(segundo).expect(401);
  });

  it('sem cookie ou com cookie inventado: 401', async () => {
    await http.post('/api/v1/auth/refresh').expect(401);
    await renovar('treeyo_refresh=inventado').expect(401);
  });

  it('sair invalida o refresh token', async () => {
    const cookie = cookieDe(await entrar().expect(200))!;
    await http.post('/api/v1/auth/logout').set('Cookie', cookie.split(';')[0]).expect(204);
    await renovar(cookie).expect(401);
  });
});

describe('limite de tentativas', () => {
  it('passa do limite por minuto: 429', async () => {
    const outra = await carregarApp({ ...MODO_JWT, AUTH_RATE_LIMIT_PER_MINUTE: '3' });
    const h = request(outra.getHttpServer());
    for (let i = 0; i < 3; i++) await h.post('/api/v1/auth/login').send({ email, password: 'errada' }).expect(401);
    await h.post('/api/v1/auth/login').send({ email, password: 'errada' }).expect(429);
    await outra.close();
  });
});
