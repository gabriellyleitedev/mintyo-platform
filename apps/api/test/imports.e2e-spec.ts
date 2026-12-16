import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { externalIds } from '../src/domain/ofxImport.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import type { OfxPreview } from '../src/modules/imports/imports.service.js';
import { ORIGEM_LIBERADA, carregarApp } from './support/app.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const URL = '/api/v1/imports/ofx/preview';

const sufixo = randomUUID().slice(0, 8);
const ana = { id: randomUUID(), email: `imp-a-${sufixo}@teste.dev` };
const bruno = { id: randomUUID(), email: `imp-b-${sufixo}@teste.dev` };
let contaAna = '';
let contaBruno = '';
let categoriaAna = '';
let app: INestApplication<Server>;

const movimento = (fitId: string, data: string, valor: string) => `<STMTTRN>\n<DTPOSTED>${data}\n<TRNAMT>${valor}\n<FITID>${fitId}\n<MEMO>Mov ${fitId}\n</STMTTRN>`;
const base64 = (...movimentos: string[]) =>
  Buffer.from(`<OFX>\n<BANKID>0341\n<ACCTID>12345-6\n<BANKTRANLIST>\n${movimentos.join('\n')}\n</BANKTRANLIST>\n</OFX>`).toString('base64');
const arquivo = base64(movimento('1', '20261203', '-10.00'), movimento('2', '20261204', '20.00'), movimento('3', '20261205', '-30.00'));

async function criarUsuario({ id, email }: typeof ana) {
  await prisma.user.create({ data: { id, email, passwordHash: '!', firstName: 'Teste', lastName: 'Extrato' } });
  const conta = await prisma.account.create({ data: { userId: id, name: 'Itaú', normalizedName: 'itau' } });
  const categoria = await prisma.category.create({ data: { userId: id, type: 'EXPENSE', name: 'Outros', normalizedName: 'outros' } });
  return { conta: conta.id, categoria: categoria.id };
}

const enviar = (corpo: object) => request(app.getHttpServer()).post(URL).send(corpo);

beforeAll(async () => {
  ({ conta: contaAna, categoria: categoriaAna } = await criarUsuario(ana));
  ({ conta: contaBruno } = await criarUsuario(bruno));
  const [primeiro] = externalIds([{ fitId: '1', date: '2026-12-03', amountCents: -1000, description: 'Mov 1' }]);
  const comum = { userId: ana.id, type: 'EXPENSE' as const, status: 'COMPLETED' as const, paymentMethod: 'PIX' as const, accountId: contaAna, categoryId: categoriaAna };
  await prisma.transaction.createMany({
    data: [
      // importado antes, e depois a pessoa mudou a data para longe
      { ...comum, amountCents: 1000n, date: new Date('2026-10-01'), externalId: primeiro },
      { ...comum, amountCents: 3000n, date: new Date('2026-12-05') },
    ],
  });
  app = await carregarApp({ NODE_ENV: 'test', AUTH_MODE: 'dev', DEV_USER_ID: ana.id, CORS_ORIGINS: ORIGEM_LIBERADA });
});

afterAll(async () => {
  await app?.close();
  const ids = [ana.id, bruno.id];
  await prisma.transaction.deleteMany({ where: { userId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
  await prisma.$disconnect();
});

describe('Prévia do extrato (e2e)', () => {
  it('diz o que já entrou, o que parece repetido e o que é novo, sem gravar nada', async () => {
    const antes = await prisma.transaction.findMany({ where: { userId: ana.id }, orderBy: { id: 'asc' } });
    const corpo = (await enviar({ accountId: contaAna, file: arquivo }).expect(200)).body as OfxPreview;

    expect(corpo.items.map((i) => i.status)).toEqual(['imported', 'new', 'possible_duplicate']);
    expect(corpo).toMatchObject({ ignored: 0, warning: null });
    expect(corpo.fileHash).toMatch(/^[0-9a-f]{64}$/);
    expect(await prisma.transaction.findMany({ where: { userId: ana.id }, orderBy: { id: 'asc' } })).toEqual(antes);
  });

  it('19 e 20. conta de outra pessoa é recusada', async () => {
    const resposta = await enviar({ accountId: contaBruno, file: arquivo }).expect(400);
    expect((resposta.body as { message: string }).message).toBe('Banco não encontrado');
  });

  it('6. arquivo que não é OFX responde 400 com a explicação', async () => {
    const resposta = await enviar({ accountId: contaAna, file: Buffer.from('oi').toString('base64') }).expect(400);
    expect((resposta.body as { message: string }).message).toContain('não é um extrato OFX');
  });

  it('21. arquivo acima de 2 MB é recusado', async () => {
    await enviar({ accountId: contaAna, file: Buffer.alloc(2_200_000, 'a').toString('base64') }).expect(400);
  });

  it('não aceita o usuário vindo no pedido', async () => {
    await enviar({ accountId: contaBruno, file: arquivo, userId: bruno.id }).expect(400);
  });

  it('18. sem login: 401', async () => {
    const semLogin = await carregarApp({ NODE_ENV: 'test', AUTH_MODE: 'jwt', JWT_SECRET: 'x'.repeat(32), CORS_ORIGINS: ORIGEM_LIBERADA });
    await request(semLogin.getHttpServer()).post(URL).send({ accountId: contaAna, file: arquivo }).expect(401);
    await semLogin.close();
  });
});

describe('Gravação do extrato (e2e)', () => {
  const gravar = (corpo: object) => request(app.getHttpServer()).post('/api/v1/imports/ofx').send(corpo);
  const previa = async (file: string) => (await enviar({ accountId: contaAna, file }).expect(200)).body as OfxPreview;
  const tudo = () => prisma.transaction.findMany({ where: { userId: ana.id }, orderBy: { id: 'asc' } });
  const outro = base64(movimento('10', '20261110', '-11.00'), movimento('11', '20261111', '22.00'));

  it('23. arquivo diferente do da prévia é recusado e nada entra', async () => {
    const { fileHash } = await previa(arquivo);
    const antes = await tudo();
    await gravar({ accountId: contaAna, file: outro, fileHash }).expect(409);
    expect(await tudo()).toEqual(antes);
  });

  it('16. erro no meio da gravação: nada entra', async () => {
    const antes = await tudo();
    const { fileHash } = await previa(outro);
    await prisma.$executeRawUnsafe(`CREATE OR REPLACE FUNCTION falha_importacao() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'falha de teste'; END $$ LANGUAGE plpgsql`);
    await prisma.$executeRawUnsafe(`CREATE TRIGGER falha_importacao BEFORE UPDATE ON accounts FOR EACH ROW WHEN (OLD.id = '${contaAna}') EXECUTE FUNCTION falha_importacao()`);
    try {
      await gravar({ accountId: contaAna, file: outro, fileHash }).expect(500);
    } finally {
      await prisma.$executeRawUnsafe('DROP TRIGGER falha_importacao ON accounts');
      await prisma.$executeRawUnsafe('DROP FUNCTION falha_importacao');
    }
    expect(await tudo()).toEqual(antes);
  });

  it('17 e 14. só acrescenta o que é novo, sem tocar no que já existia', async () => {
    const antes = await tudo();
    const { fileHash } = await previa(arquivo);
    const resposta = await gravar({ accountId: contaAna, file: arquivo, fileHash }).expect(201);
    expect(resposta.body).toEqual({ imported: 1 });
    const depois = await tudo();
    expect(depois.filter((t) => antes.some((a) => a.id === t.id))).toEqual(antes);
    expect(depois.filter((t) => !antes.some((a) => a.id === t.id))).toMatchObject([{ type: 'INCOME', status: 'COMPLETED', amountCents: 2000n, description: 'Mov 2' }]);
  });

  it('8. importar o mesmo arquivo de novo não traz nada', async () => {
    const { fileHash, items } = await previa(arquivo);
    expect(items.map((i) => i.status)).toEqual(['imported', 'imported', 'possible_duplicate']);
    expect((await gravar({ accountId: contaAna, file: arquivo, fileHash }).expect(201)).body).toEqual({ imported: 0 });
  });

  it('respeita o que a pessoa marcou e desmarcou', async () => {
    const { fileHash, items } = await previa(arquivo);
    const corpo = { accountId: contaAna, file: arquivo, fileHash, include: [items[2].externalId] };
    expect((await gravar(corpo).expect(201)).body).toEqual({ imported: 1 });
    const novo = await previa(outro);
    const pulando = { accountId: contaAna, file: outro, fileHash: novo.fileHash, skip: [novo.items[0].externalId] };
    expect((await gravar(pulando).expect(201)).body).toEqual({ imported: 1 });
  });

  it('10. duas confirmações ao mesmo tempo não duplicam', async () => {
    const file = base64(movimento('20', '20260901', '-33.00'), movimento('21', '20260902', '-44.00'));
    const { fileHash } = await previa(file);
    const corpo = { accountId: contaAna, file, fileHash };
    const respostas = await Promise.all([gravar(corpo), gravar(corpo)]);
    expect(respostas.map((r) => r.status)).toEqual([201, 201]);
    expect(respostas.reduce((t, r) => t + (r.body as { imported: number }).imported, 0)).toBe(2);
  });

  it('22. depois da primeira importação, extrato de outra conta do mesmo banco avisa', async () => {
    const deOutra = Buffer.from(Buffer.from(arquivo, 'base64').toString().replace('12345-6', '999-9')).toString('base64');
    expect((await previa(deOutra)).warning).toContain('outra conta');
  });

  it('24. salvar um lançamento noutra aba não apaga os importados', async () => {
    const importados = () => prisma.transaction.count({ where: { userId: ana.id, externalId: { not: null }, deletedAt: null } });
    const antes = await importados();
    const manual = (await tudo()).find((t) => !t.externalId)!;
    await request(app.getHttpServer()).patch(`/api/v1/transactions/${manual.id}`).send({ description: 'editado na outra aba' }).expect(200);
    expect(await importados()).toBe(antes);
  });
});
