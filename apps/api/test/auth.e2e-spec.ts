import { createHash, randomUUID } from 'node:crypto';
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
const SENHA = 'Uma senha boa 123!';

let app: INestApplication<Server>;
let http: ReturnType<typeof request>;
const enviados: MailMessage[] = [];

const cadastrar = (dados: Record<string, unknown> = {}) =>
  http.post('/api/v1/auth/register').send({ firstName: 'Ana', lastName: 'Teste', email, password: SENHA, plan: 'SPROUT', acceptTerms: true, ...dados });
const tentados = new Set<string>();
const entrar = (senha = SENHA, comEmail = email) => {
  tentados.add(comEmail);
  return http.post('/api/v1/auth/login').send({ email: comEmail, password: senha });
};
const destravar = (code: string, comEmail = email) => http.post('/api/v1/auth/unlock').send({ email: comEmail, code });
const cookieDe = (resposta: request.Response) => ([] as string[]).concat(resposta.headers['set-cookie'] ?? []).find((c) => c.startsWith('mintyo_refresh='));
const renovar = (cookie: string) => http.post('/api/v1/auth/refresh').set('Cookie', cookie.split(';')[0]);
const comToken = (token: string) => http.get('/api/v1/users/me').set('Authorization', `Bearer ${token}`);
const confirmar = (code: string, comEmail = email, password = SENHA) => http.post('/api/v1/auth/verify-email').send({ email: comEmail, code, password });
const reenviar = (comEmail = email) => http.post('/api/v1/auth/resend-code').send({ email: comEmail });
const ultimoCodigo = (para = email) => enviados.findLast((m) => m.to === para)?.subject.match(/\d{6}/)?.[0];
const codigoErrado = (certo: string) => String((Number(certo) + 1) % 1_000_000).padStart(6, '0');
const usuarioDe = (comEmail: string) => prisma.user.findUniqueOrThrow({ where: { email: comEmail }, include: { emailCodes: true } });
const codigoPendente = async (comEmail: string) => (await usuarioDe(comEmail)).emailCodes.find((c) => c.purpose === 'VERIFY_EMAIL');
const hashDoEmail = (comEmail: string) => createHash('sha256').update(comEmail).digest('hex');
const envelhecerCodigo = async (comEmail: string, ms: number) => {
  const atual = (await codigoPendente(comEmail))!;
  const atras = (data: Date) => new Date(data.getTime() - ms);
  await prisma.emailCode.update({
    where: { userId_purpose: { userId: atual.userId, purpose: atual.purpose } },
    data: { createdAt: atras(atual.createdAt), expiresAt: atras(atual.expiresAt) },
  });
};
const novaConta = async (prefixo: string) => {
  const conta = `${prefixo}-${sufixo}@teste.dev`;
  await cadastrar({ email: conta }).expect(201);
  await confirmar(ultimoCodigo(conta)!, conta).expect(200);
  return conta;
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
  await prisma.loginAttempt.deleteMany({ where: { emailHash: { in: [...tentados].map(hashDoEmail) } } });
  await prisma.$disconnect();
});

describe('cadastro', () => {
  it('cria a conta sem confirmar, com a senha e o código guardados só como hash', async () => {
    await cadastrar().expect(201);
    const usuario = await usuarioDe(email);
    expect(usuario.passwordHash).toMatch(/^scrypt\$/);
    expect(usuario.passwordHash).not.toContain(SENHA);
    expect(usuario.emailVerifiedAt).toBeNull();
    expect(usuario.termsAcceptedAt).not.toBeNull();
    expect(ultimoCodigo()).toMatch(/^\d{6}$/);
    expect((await codigoPendente(email))?.codeHash).not.toContain(ultimoCodigo());
  });

  it('e-mail repetido (com outra caixa) recebe a mesma resposta e não duplica', async () => {
    const resposta = await cadastrar({ email: email.toUpperCase() }).expect(201);
    expect(resposta.body).toEqual({ message: 'Se o e-mail puder ser usado, enviamos um código para ele.' });
    expect(await prisma.user.count({ where: { email } })).toBe(1);
  });

  it.each([
    ['senha curta', { password: '1234567' }],
    ['senha sem símbolo', { password: 'Abcdefg12' }],
    ['senha com o próprio nome', { password: 'Teste#2026x' }],
    ['sem aceitar os termos', { acceptTerms: false }],
    ['sem plano', { plan: undefined }],
    ['com plano que não existe', { plan: 'VIP' }],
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
    expect((await codigoPendente(email))?.attempts).toBe(0);
  });

  it('código certo confirma o e-mail e já entra', async () => {
    await confirmar(codigoErrado(ultimoCodigo()!)).expect(400);
    const resposta = await confirmar(ultimoCodigo()!).expect(200);
    expect(resposta.body).toMatchObject({ expiresIn: 900, user: { email } });
    expect(cookieDe(resposta)).toBeDefined();
    const usuario = await usuarioDe(email);
    expect(usuario.emailVerifiedAt).not.toBeNull();
    expect(await codigoPendente(email)).toBeUndefined();
  });

  it('depois de confirmado, o código não serve de novo e nada é reenviado', async () => {
    await confirmar(ultimoCodigo()!).expect(400);
    const antes = enviados.length;
    await reenviar().expect(200);
    await cadastrar().expect(201);
    expect(enviados.length).toBe(antes);
  });

  it('depois de 3 tentativas erradas, nem o código certo vale', async () => {
    const outro = `tentativas-${sufixo}@teste.dev`;
    await cadastrar({ email: outro }).expect(201);
    const certo = ultimoCodigo(outro)!;
    for (let i = 0; i < 3; i++) await confirmar(codigoErrado(certo), outro).expect(400);
    await confirmar(certo, outro).expect(400);
    expect((await usuarioDe(outro)).emailVerifiedAt).toBeNull();
  });

  it('refazer o cadastro sem confirmar: vale a senha nova e o nome novo', async () => {
    const conta = `refeito-${sufixo}@teste.dev`;
    const nova = 'Segunda boa 456!';
    await cadastrar({ email: conta }).expect(201);
    await cadastrar({ email: conta, password: nova, firstName: 'Bia' }).expect(201);
    await entrar(nova, conta).expect(403);
    const resposta = await confirmar(ultimoCodigo(conta)!, conta, nova).expect(200);
    expect(resposta.body).toMatchObject({ user: { firstName: 'Bia' } });
    await entrar(SENHA, conta).expect(401);
    await entrar(nova, conta).expect(200);
  }, 20_000);

  it.each(['antes', 'depois'])('quem cadastrou o e-mail de outra pessoa %s dela não fica com acesso', async (ordem) => {
    const conta = `dona-${ordem}-${sufixo}@teste.dev`;
    const invasora = 'Invasora 789!';
    const senhas = ordem === 'antes' ? [invasora, SENHA] : [SENHA, invasora];
    for (const password of senhas) await cadastrar({ email: conta, password }).expect(201);
    await confirmar(ultimoCodigo(conta)!, conta, SENHA).expect(200);
    await entrar(invasora, conta).expect(401);
    await entrar(SENHA, conta).expect(200);
  });

  it('cadastrar de novo não muda uma conta já confirmada', async () => {
    const conta = await novaConta('intocada');
    const antes = await usuarioDe(conta);
    await cadastrar({ email: conta, password: 'Invasora 789!', firstName: 'Bia' }).expect(201);
    expect(await usuarioDe(conta)).toEqual(antes);
  });

  it('sem senha ou com senha fraca não confirma nem gasta o código', async () => {
    const conta = `vazia-${sufixo}@teste.dev`;
    await cadastrar({ email: conta }).expect(201);
    const codigo = ultimoCodigo(conta)!;
    await http.post('/api/v1/auth/verify-email').send({ email: conta, code: codigo }).expect(400);
    await confirmar(codigo, conta, 'fraca').expect(400);
    await confirmar(codigo, conta).expect(200);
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
    const falso = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(randomUUID()).setIssuer('mintyo')
      .setAudience('mintyo-api').setExpirationTime('15m').sign(new TextEncoder().encode('outra-chave-qualquer-com-32-caracteres!!'));
    await comToken(falso).expect(401);
  });

  it('token vencido: 401', async () => {
    const usuario = await prisma.user.findUniqueOrThrow({ where: { email } });
    const vencido = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(usuario.id).setIssuer('mintyo')
      .setAudience('mintyo-api').setIssuedAt(Math.floor(Date.now() / 1000) - 3600).setExpirationTime(Math.floor(Date.now() / 1000) - 60)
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
    await renovar('mintyo_refresh=inventado').expect(401);
  });

  it('sair invalida o refresh token', async () => {
    const cookie = cookieDe(await entrar().expect(200))!;
    await http.post('/api/v1/auth/logout').set('Cookie', cookie.split(';')[0]).expect(204);
    await renovar(cookie).expect(401);
  });
});

describe('bloqueio depois de 3 senhas erradas', () => {
  const MENSAGEM = 'Login bloqueado por 15 minutos depois de 3 senhas erradas. Se a conta existir, enviamos um código para destravar.';

  it('2 erros dão 401; o 3º bloqueia, avisa por e-mail e nem a senha certa entra', async () => {
    const conta = await novaConta('bloqueio');
    await entrar('errada', conta).expect(401);
    await entrar('errada', conta).expect(401);
    const terceira = await entrar('errada', conta).expect(423);
    expect((terceira.body as ErrorResponse).message).toBe(MENSAGEM);
    expect(enviados.at(-1)).toMatchObject({ to: conta, subject: 'Login bloqueado na Mintyo' });
    await entrar(SENHA, conta).expect(423);
  });

  it('o código do e-mail destrava e a senha volta a ser pedida', async () => {
    const conta = `bloqueio-${sufixo}@teste.dev`;
    const codigo = enviados.at(-1)!.text.match(/\d{6}/)![0];
    await destravar(codigoErrado(codigo), conta).expect(400);
    await destravar(codigo, conta).expect(200);
    await destravar(codigo, conta).expect(400);
    await entrar('errada', conta).expect(401);
    await entrar(SENHA, conta).expect(200);
  });

  it('reenvia o código de destravar só com o login bloqueado e depois de 60 segundos', async () => {
    const reenviarDestrave = (conta: string) => http.post('/api/v1/auth/resend-unlock').send({ email: conta }).expect(200);
    const livre = await novaConta('livre');
    const conta = await novaConta('reenvio');
    for (let i = 0; i < 3; i++) await entrar('errada', conta);
    const antes = enviados.length;
    const resposta = await reenviarDestrave(livre);
    expect((await reenviarDestrave(`ninguem-${sufixo}@teste.dev`)).body).toEqual(resposta.body);
    expect((await reenviarDestrave(conta)).body).toEqual(resposta.body);
    expect(enviados.length).toBe(antes);
    await prisma.emailCode.updateMany({ where: { user: { email: conta }, purpose: 'UNLOCK_LOGIN' }, data: { createdAt: new Date(Date.now() - 61_000) } });
    await reenviarDestrave(conta);
    expect(enviados.length).toBe(antes + 1);
    await destravar(enviados.at(-1)!.text.match(/\d{6}/)![0], conta).expect(200);
    await entrar(SENHA, conta).expect(200);
  }, 20_000);

  it('e-mail sem conta bloqueia igual, sem enviar nada', async () => {
    const ninguem = `fantasma-${sufixo}@teste.dev`;
    const antes = enviados.length;
    await entrar('errada', ninguem).expect(401);
    await entrar('errada', ninguem).expect(401);
    const terceira = await entrar('errada', ninguem).expect(423);
    expect((terceira.body as ErrorResponse).message).toBe(MENSAGEM);
    expect(enviados.length).toBe(antes);
    await destravar('123456', ninguem).expect(400);
  });

  it('acertar a senha zera a contagem', async () => {
    const conta = await novaConta('zera');
    await entrar('errada', conta).expect(401);
    await entrar('errada', conta).expect(401);
    await entrar(SENHA, conta).expect(200);
    await entrar('errada', conta).expect(401);
    await entrar('errada', conta).expect(401);
  });

  it('chutes em paralelo não passam de 3 conferências', async () => {
    const conta = await novaConta('paralelo');
    const respostas = await Promise.all(Array.from({ length: 8 }, () => entrar('errada', conta)));
    expect(respostas.filter((r) => r.status === 401)).toHaveLength(2);
    expect(respostas.filter((r) => r.status === 423)).toHaveLength(6);
  });

  it('passados os 15 minutos, a senha certa entra de novo', async () => {
    const conta = `paralelo-${sufixo}@teste.dev`;
    await prisma.loginAttempt.update({ where: { emailHash: hashDoEmail(conta) }, data: { lockedUntil: new Date(Date.now() - 1000) } });
    await entrar(SENHA, conta).expect(200);
  });
});

describe('esqueci a senha', () => {
  const NOVA = 'Outra boa 456!';
  const esqueci = (conta: string) => http.post('/api/v1/auth/forgot-password').send({ email: conta });
  const redefinir = (conta: string, code: string, password = NOVA) => http.post('/api/v1/auth/reset-password').send({ email: conta, code, password });
  const codigoDe = (conta: string) => enviados.findLast((m) => m.to === conta && m.subject === 'Nova senha na Mintyo')!.text.match(/\d{6}/)![0];

  it('troca a senha, derruba as sessões abertas e a senha antiga deixa de valer', async () => {
    const conta = await novaConta('esqueci');
    const cookie = cookieDe(await entrar(SENHA, conta).expect(200))!;
    await esqueci(conta).expect(200);
    const codigo = codigoDe(conta);
    await redefinir(conta, codigoErrado(codigo)).expect(400);
    await redefinir(conta, codigo).expect(200);
    await redefinir(conta, codigo).expect(400);
    await renovar(cookie).expect(401);
    await entrar(SENHA, conta).expect(401);
    await entrar(NOVA, conta).expect(200);
  });

  it('destrava o login bloqueado', async () => {
    const conta = await novaConta('esqueci-travada');
    for (let i = 0; i < 3; i++) await entrar('errada', conta);
    await esqueci(conta).expect(200);
    await redefinir(conta, codigoDe(conta)).expect(200);
    await entrar(NOVA, conta).expect(200);
  });

  it('e-mail sem conta: mesma resposta e nada é enviado', async () => {
    const conta = await novaConta('esqueci-igual');
    const existe = await esqueci(conta).expect(200);
    const antes = enviados.length;
    const naoExiste = await esqueci(`nada-${sufixo}@teste.dev`).expect(200);
    expect(naoExiste.body).toEqual(existe.body);
    expect(enviados.length).toBe(antes);
    await redefinir(`nada-${sufixo}@teste.dev`, '123456').expect(400);
  });

  it('senha fraca é recusada sem gastar o código; o nome só entra na regra com o código certo', async () => {
    const conta = await novaConta('esqueci-fraca');
    await esqueci(conta).expect(200);
    const codigo = codigoDe(conta);
    await redefinir(conta, codigo, 'fracafraca').expect(400);
    const comNome = 'Souteste 987!';
    const errado = await redefinir(conta, codigoErrado(codigo), comNome).expect(400);
    expect((errado.body as ErrorResponse).message).toBe('Código inválido ou vencido');
    const certo = await redefinir(conta, codigo, comNome).expect(400);
    expect((certo.body as ErrorResponse).message).toBe('Evite seu nome, e-mail ou senhas comuns');
    await redefinir(conta, codigo).expect(200);
  });

  it('o código de confirmar e-mail não troca a senha', async () => {
    const conta = `esqueci-outro-${sufixo}@teste.dev`;
    await cadastrar({ email: conta }).expect(201);
    await redefinir(conta, ultimoCodigo(conta)!).expect(400);
  });

  it('no máximo 10 códigos por dia', async () => {
    const conta = await novaConta('esqueci-limite');
    const total = () => enviados.filter((m) => m.to === conta && m.subject === 'Nova senha na Mintyo').length;
    const { id } = await usuarioDe(conta);
    const onde = { userId_purpose: { userId: id, purpose: 'RESET_PASSWORD' as const } };
    for (let i = 0; i < 12; i++) {
      await esqueci(conta).expect(200);
      await prisma.emailCode.update({ where: onde, data: { createdAt: new Date(Date.now() - 61_000) } });
    }
    expect(total()).toBe(10);
    await prisma.emailCode.update({ where: onde, data: { windowStart: new Date(Date.now() - 25 * 3_600_000) } });
    await esqueci(conta).expect(200);
    expect(total()).toBe(11);
  });
});

describe('excluir a conta', () => {
  const excluir = (token: string, password: string) => http.delete('/api/v1/users/me').set('Authorization', `Bearer ${token}`).send({ password });
  const tokenDe = async (conta: string) => ((await entrar(SENHA, conta).expect(200)).body as { accessToken: string }).accessToken;

  it('sem login: 401', async () => {
    await http.delete('/api/v1/users/me').send({ password: SENHA }).expect(401);
  });

  it('senha errada não apaga; 3 erros bloqueiam', async () => {
    const conta = await novaConta('excluir-errada');
    const token = await tokenDe(conta);
    await excluir(token, 'errada').expect(400);
    await excluir(token, 'errada').expect(400);
    await excluir(token, 'errada').expect(423);
    await excluir(token, SENHA).expect(423);
    await usuarioDe(conta);
  });

  it('apaga tudo da pessoa, só dela, e a sessão deixa de valer', async () => {
    const conta = await novaConta('excluir');
    const { id: userId } = await usuarioDe(conta);
    const token = await tokenDe(conta);
    const banco = await prisma.account.create({ data: { userId, name: 'Itaú', normalizedName: 'itau' } });
    const cat = await prisma.category.create({ data: { userId, type: 'EXPENSE', name: 'Luz', normalizedName: 'luz' } });
    await prisma.userSettings.update({ where: { userId }, data: { defaultAccountId: banco.id } });
    await prisma.transaction.create({
      data: { userId, type: 'EXPENSE', status: 'COMPLETED', amountCents: 500n, date: new Date('2026-05-01'), paymentMethod: 'PIX', accountId: banco.id, categoryId: cat.id },
    });
    const outros = await prisma.user.count({ where: { id: { not: userId }, email: { endsWith: `${sufixo}@teste.dev` } } });

    await excluir(token, SENHA).expect(204);
    const onde = { where: { userId } };
    const restos = await Promise.all([
      prisma.user.count({ where: { id: userId } }), prisma.transaction.count(onde), prisma.account.count(onde), prisma.category.count(onde),
      prisma.refreshToken.count(onde), prisma.emailCode.count(onde), prisma.userSettings.count(onde),
    ]);
    expect(restos).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(await prisma.user.count({ where: { id: { not: userId }, email: { endsWith: `${sufixo}@teste.dev` } } })).toBe(outros);
    await comToken(token).expect(404);
    await entrar(SENHA, conta).expect(401);
  });
});

describe('limpeza automática', () => {
  it('apaga de vez o lançamento excluído há mais de 7 dias e mantém o recente', async () => {
    const conta = await novaConta('limpeza');
    const { id: userId } = await usuarioDe(conta);
    const banco = await prisma.account.create({ data: { userId, name: 'Itaú', normalizedName: 'itau' } });
    const cat = await prisma.category.create({ data: { userId, type: 'EXPENSE', name: 'Luz', normalizedName: 'luz' } });
    const dia = 24 * 3_600_000;
    const criar = (deletedAt: Date | null) => prisma.transaction.create({
      data: { userId, type: 'EXPENSE', status: 'COMPLETED', amountCents: 1n, date: new Date('2026-05-01'), paymentMethod: 'PIX', accountId: banco.id, categoryId: cat.id, deletedAt },
    });
    await criar(new Date(Date.now() - 8 * dia));
    const recente = await criar(new Date(Date.now() - dia));
    const ativo = await criar(null);
    const { CleanupService } = await import('../src/modules/cleanup/cleanup.service.js');
    await app.get(CleanupService, { strict: false }).run();
    const ficou = await prisma.transaction.findMany({ where: { userId }, select: { id: true } });
    expect(ficou.map((t) => t.id).sort()).toEqual([recente.id, ativo.id].sort());
  });
});

describe('ninguém vira outra pessoa nem admin', () => {
  it.each([['role', 'admin'], ['isAdmin', true], ['admin', true], ['id', randomUUID()], ['userId', randomUUID()]])('cadastro com "%s" a mais: 400', async (campo, valor) => {
    await cadastrar({ email: `adm-${sufixo}@teste.dev`, [campo]: valor }).expect(400);
  });

  it('trocar o id dentro do token (sem a chave do servidor): 401', async () => {
    const { accessToken } = (await entrar().expect(200)).body as { accessToken: string };
    const vitima = await novaConta('vitima');
    const [cabeca, corpo, assinatura] = accessToken.split('.');
    const dados = { ...(JSON.parse(Buffer.from(corpo, 'base64url').toString()) as object), sub: (await usuarioDe(vitima)).id, role: 'admin' };
    await comToken([cabeca, Buffer.from(JSON.stringify(dados)).toString('base64url'), assinatura].join('.')).expect(401);
    const semAssinatura = Buffer.from(JSON.stringify({ alg: 'none' })).toString('base64url');
    await comToken(`${semAssinatura}.${Buffer.from(JSON.stringify(dados)).toString('base64url')}.`).expect(401);
  });

  it('mandar o id de outra pessoa no pedido não muda de quem são os dados', async () => {
    const { accessToken } = (await entrar().expect(200)).body as { accessToken: string };
    const { id } = await usuarioDe(`vitima-${sufixo}@teste.dev`);
    const eu = await http.get('/api/v1/users/me').query({ id, userId: id }).set('x-user-id', id).set('Authorization', `Bearer ${accessToken}`).expect(200);
    expect((eu.body as { email: string }).email).toBe(email);
    await http.get('/api/v1/transactions').query({ userId: id }).set('Authorization', `Bearer ${accessToken}`).expect(400);
  });
});

describe('cadastro fechado', () => {
  it('com SIGNUP_ENABLED=false ninguém cria conta: 403 e nenhum e-mail', async () => {
    process.env.SIGNUP_ENABLED = 'false';
    try {
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ firstName: 'Ana', lastName: 'Lima', email: 'fechado@exemplo.com', password: SENHA, plan: 'SPROUT', acceptTerms: true })
        .expect(403);
      expect(await prisma.user.count({ where: { email: 'fechado@exemplo.com' } })).toBe(0);
    } finally {
      delete process.env.SIGNUP_ENABLED;
    }
  });
});

describe('limite de tentativas', () => {
  it('passa do limite por minuto: 429', async () => {
    const outra = await carregarApp({ ...MODO_JWT, AUTH_RATE_LIMIT_PER_MINUTE: '3' });
    const h = request(outra.getHttpServer());
    const tentar = (i: number) => {
      tentados.add(`limite-${i}-${sufixo}@teste.dev`);
      return h.post('/api/v1/auth/login').send({ email: `limite-${i}-${sufixo}@teste.dev`, password: 'errada' });
    };
    for (let i = 0; i < 3; i++) await tentar(i).expect(401);
    await tentar(3).expect(429);
    await outra.close();
  });
});
