import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ErrorResponse } from '../src/common/filters/http-exception.filter.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import type { TransactionResponse } from '../src/modules/transactions/transaction.mapper.js';
import type { TransactionPage } from '../src/modules/transactions/transactions.service.js';
import { ORIGEM_LIBERADA, carregarApp } from './support/app.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const URL = '/api/v1/transactions';

// A é quem está logado; B é o "vizinho" cujos dados A nunca pode ver nem mexer.
const sufixo = randomUUID().slice(0, 8);
const A = { id: randomUUID(), email: `a-${sufixo}@teste.dev` };
const B = { id: randomUUID(), email: `b-${sufixo}@teste.dev` };

async function criarUsuario({ id, email }: typeof A) {
  await prisma.user.create({ data: { id, email, passwordHash: '!', firstName: 'Teste', lastName: 'Lançamentos' } });
  const conta = await prisma.account.create({ data: { userId: id, name: 'Nubank PJ', normalizedName: 'nubank pj' } });
  const saida = await prisma.category.create({ data: { userId: id, type: 'EXPENSE', name: 'Aluguel', normalizedName: 'aluguel' } });
  const entrada = await prisma.category.create({ data: { userId: id, type: 'INCOME', name: 'Vendas', normalizedName: 'vendas' } });
  const contato = await prisma.contact.create({ data: { userId: id, name: 'Loja Bela Vista', normalizedName: 'loja bela vista' } });
  return { contaId: conta.id, saidaId: saida.id, entradaId: entrada.id, contatoId: contato.id };
}

let app: INestApplication<Server>;
let http: ReturnType<typeof request>;
let dadosA: Awaited<ReturnType<typeof criarUsuario>>;
let dadosB: Awaited<ReturnType<typeof criarUsuario>>;
let lancamentoB: { id: string; updatedAt: Date };

const novo = (dados: Record<string, unknown> = {}) => ({
  type: 'EXPENSE',
  status: 'COMPLETED',
  amountCents: 150050,
  date: '2099-01-10',
  paymentMethod: 'PIX',
  accountId: dadosA.contaId,
  categoryId: dadosA.saidaId,
  ...dados,
});

async function criar(dados: Record<string, unknown> = {}) {
  const resposta = await http.post(URL).send(novo(dados)).expect(201);
  return resposta.body as TransactionResponse;
}

beforeAll(async () => {
  dadosA = await criarUsuario(A);
  dadosB = await criarUsuario(B);
  lancamentoB = await prisma.transaction.create({
    data: {
      userId: B.id, type: 'EXPENSE', status: 'PENDING', amountCents: 99_900n, date: new Date('2099-01-15'),
      paymentMethod: 'PIX', accountId: dadosB.contaId, categoryId: dadosB.saidaId, description: 'do B',
    },
  });
  app = await carregarApp({ NODE_ENV: 'test', AUTH_MODE: 'dev', DEV_USER_ID: A.id, CORS_ORIGINS: ORIGEM_LIBERADA });
  http = request(app.getHttpServer());
});

afterAll(async () => {
  await app?.close();
  const ids = [A.id, B.id];
  await prisma.transaction.deleteMany({ where: { userId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
  await prisma.$disconnect();
});

// Confere que o lançamento do B continua exatamente como estava.
async function lancamentoBIntacto() {
  const atual = await prisma.transaction.findUniqueOrThrow({ where: { id: lancamentoB.id } });
  expect(atual).toMatchObject({ amountCents: 99_900n, description: 'do B', deletedAt: null, updatedAt: lancamentoB.updatedAt });
}

describe('POST /transactions', () => {
  it('cria em centavos e devolve sem dados internos', async () => {
    const criado = await criar({ description: '  Aluguel da sala  ' });
    expect(criado).toMatchObject({
      type: 'EXPENSE',
      status: 'COMPLETED',
      amountCents: 150050,
      date: '2099-01-10',
      description: 'Aluguel da sala',
      account: { id: dadosA.contaId, name: 'Nubank PJ' },
      category: { id: dadosA.saidaId, name: 'Aluguel' },
    });
    expect(criado).not.toHaveProperty('userId');
    expect(criado).not.toHaveProperty('deletedAt');
  });

  it.each([
    ['valor zero', { amountCents: 0 }],
    ['valor negativo', { amountCents: -100 }],
    ['valor com fração de centavo', { amountCents: 15.5 }],
    ['valor como texto', { amountCents: '1500' }],
    ['valor acima do limite', { amountCents: 100_000_000_000 }],
    ['data que não existe', { date: '2026-02-30' }],
    ['data no formato brasileiro', { date: '10/01/2099' }],
    ['tipo desconhecido', { type: 'TRANSFER' }],
    ['tentativa de escolher o dono', { userId: 'qualquer' }],
  ])('recusa %s com 400 no formato padrão', async (_caso, dados) => {
    const resposta = await http.post(URL).send(novo(dados)).expect(400);
    expect(resposta.body).toMatchObject({ statusCode: 400, error: 'BAD_REQUEST', path: URL });
  });

  it('aceita o id gerado pelo app', async () => {
    const id = randomUUID();
    expect((await criar({ id })).id).toBe(id);
    const repetido = await http.post(URL).send(novo({ id })).expect(409);
    expect((repetido.body as ErrorResponse).message).toBe('Já existe um lançamento com esse id');
  });

  it('id de um lançamento do outro usuário responde 409 e não mexe nele', async () => {
    await http.post(URL).send(novo({ id: lancamentoB.id })).expect(409);
    await lancamentoBIntacto();
  });

  it('PATCH não troca o id', async () => {
    const criado = await criar();
    await http.patch(`${URL}/${criado.id}`).send({ id: randomUUID() }).expect(400);
  });

  it('recusa banco do outro usuário', async () => {
    const resposta = await http.post(URL).send(novo({ accountId: dadosB.contaId })).expect(400);
    expect((resposta.body as ErrorResponse).message).toBe('Banco não encontrado');
  });

  it('recusa categoria do outro usuário', async () => {
    const resposta = await http.post(URL).send(novo({ categoryId: dadosB.saidaId })).expect(400);
    expect((resposta.body as ErrorResponse).message).toBe('Categoria não encontrada');
  });

  it('recusa categoria de outro tipo (entrada com categoria de saída)', async () => {
    const resposta = await http.post(URL).send(novo({ type: 'INCOME' })).expect(400);
    expect((resposta.body as ErrorResponse).message).toBe('A categoria não é deste tipo de lançamento');
  });
});

describe('Cliente ou fornecedor do lançamento', () => {
  it('guarda o contato, troca e tira com null', async () => {
    const criado = await criar({ contactId: dadosA.contatoId });
    expect(criado.contact).toEqual({ id: dadosA.contatoId, name: 'Loja Bela Vista' });
    const semContato = await http.patch(`${URL}/${criado.id}`).send({ contactId: null }).expect(200);
    expect((semContato.body as TransactionResponse).contact).toBeNull();
    expect((await criar()).contact).toBeNull();
  });

  it('recusa o contato do outro usuário, ao criar e ao editar', async () => {
    const resposta = await http.post(URL).send(novo({ contactId: dadosB.contatoId })).expect(400);
    expect((resposta.body as ErrorResponse).message).toBe('Contato não encontrado');
    const criado = await criar();
    await http.patch(`${URL}/${criado.id}`).send({ contactId: dadosB.contatoId }).expect(400);
    expect((await prisma.transaction.findUniqueOrThrow({ where: { id: criado.id } })).contactId).toBeNull();
  });

  it('GET /contacts lista só os da pessoa e POST não duplica pelo jeito de escrever', async () => {
    const igual = await http.post('/api/v1/contacts').send({ name: '  loja   BELA vista ' }).expect(200);
    expect(igual.body).toEqual({ id: dadosA.contatoId, name: 'Loja Bela Vista' });
    const lista = (await http.get('/api/v1/contacts').expect(200)).body as { id: string }[];
    expect(lista.map((c) => c.id)).toEqual([dadosA.contatoId]);
  });
});

describe('GET /transactions', () => {
  beforeAll(async () => {
    await criar({ date: '2099-02-01', amountCents: 100 });
    await criar({ date: '2099-02-03', amountCents: 300, status: 'PENDING' });
    await criar({ date: '2099-02-02', amountCents: 200, type: 'INCOME', categoryId: dadosA.entradaId });
  });

  const listar = async (query: Record<string, string | number>) =>
    (await http.get(URL).query(query).expect(200)).body as TransactionPage;

  it('pagina do mais recente para o mais antigo', async () => {
    const pagina1 = await listar({ from: '2099-02-01', to: '2099-02-28', pageSize: 2 });
    expect(pagina1).toMatchObject({ total: 3, page: 1, pageSize: 2 });
    expect(pagina1.items.map((t) => t.date)).toEqual(['2099-02-03', '2099-02-02']);

    const pagina2 = await listar({ from: '2099-02-01', to: '2099-02-28', pageSize: 2, page: 2 });
    expect(pagina2.items.map((t) => t.date)).toEqual(['2099-02-01']);
  });

  it('filtra por tipo e por status', async () => {
    expect((await listar({ from: '2099-02-01', type: 'INCOME' })).items.map((t) => t.amountCents)).toEqual([200]);
    expect((await listar({ from: '2099-02-01', status: 'PENDING' })).items.map((t) => t.amountCents)).toEqual([300]);
  });

  it('nunca mostra lançamentos do outro usuário', async () => {
    const tudo = await listar({ pageSize: 100 });
    expect(tudo.items.some((t) => t.id === lancamentoB.id)).toBe(false);
    expect((await listar({ from: '2099-01-15', to: '2099-01-15' })).total).toBe(0);
  });

  it.each([
    ['período invertido', { from: '2099-02-10', to: '2099-02-01' }],
    ['página zero', { page: 0 }],
    ['página grande demais', { pageSize: 101 }],
    ['data inválida', { from: '2099-13-01' }],
  ])('recusa %s com 400', async (_caso, query) => {
    await http.get(URL).query(query).expect(400);
  });
});

describe('GET /transactions/:id', () => {
  it('mostra o próprio lançamento', async () => {
    const criado = await criar();
    await http.get(`${URL}/${criado.id}`).expect(200, JSON.parse(JSON.stringify(criado)) as object);
  });

  it('responde 404 para lançamento do outro usuário, igual a um que não existe', async () => {
    const doB = await http.get(`${URL}/${lancamentoB.id}`).expect(404);
    const inexistente = await http.get(`${URL}/${randomUUID()}`).expect(404);
    expect((doB.body as ErrorResponse).message).toBe((inexistente.body as ErrorResponse).message);
  });

  it('responde 400 para id que não é UUID', async () => {
    await http.get(`${URL}/abc`).expect(400);
  });
});

describe('PATCH /transactions/:id', () => {
  it('altera só os campos enviados e apaga a descrição com texto vazio', async () => {
    const criado = await criar({ description: 'antes' });
    const resposta = await http.patch(`${URL}/${criado.id}`).send({ amountCents: 990, description: '' }).expect(200);
    expect(resposta.body).toMatchObject({ amountCents: 990, description: null, date: criado.date, type: criado.type });
  });

  it('confere a categoria quando o tipo muda', async () => {
    const criado = await criar();
    await http.patch(`${URL}/${criado.id}`).send({ type: 'INCOME' }).expect(400);
    await http.patch(`${URL}/${criado.id}`).send({ type: 'INCOME', categoryId: dadosA.entradaId }).expect(200);
  });

  it('NÃO edita lançamento do outro usuário: 404 e banco intacto', async () => {
    await http.patch(`${URL}/${lancamentoB.id}`).send({ amountCents: 1, description: 'invadido' }).expect(404);
    await lancamentoBIntacto();
  });
});

describe('DELETE /transactions/:id', () => {
  it('NÃO apaga lançamento do outro usuário: 404 e banco intacto', async () => {
    await http.delete(`${URL}/${lancamentoB.id}`).expect(404);
    await lancamentoBIntacto();
  });

  it('apaga de forma lógica: some da API, mas fica no banco', async () => {
    const criado = await criar({ date: '2099-03-01' });
    await http.delete(`${URL}/${criado.id}`).expect(204);

    await http.get(`${URL}/${criado.id}`).expect(404);
    await http.patch(`${URL}/${criado.id}`).send({ amountCents: 1 }).expect(404);
    await http.delete(`${URL}/${criado.id}`).expect(404);
    expect((await http.get(URL).query({ from: '2099-03-01', to: '2099-03-01' })).body).toMatchObject({ total: 0 });

    const noBanco = await prisma.transaction.findUniqueOrThrow({ where: { id: criado.id } });
    expect(noBanco.deletedAt).toBeInstanceOf(Date);
  });

  it('desfaz a exclusão com restore', async () => {
    const criado = await criar();
    await http.delete(`${URL}/${criado.id}`).expect(204);
    await http.post(`${URL}/${criado.id}/restore`).expect(200);
    await http.get(`${URL}/${criado.id}`).expect(200);
    // Só restaura o que está apagado
    await http.post(`${URL}/${criado.id}/restore`).expect(404);
  });

  it('NÃO restaura lançamento do outro usuário', async () => {
    await prisma.transaction.update({ where: { id: lancamentoB.id }, data: { deletedAt: new Date('2099-01-01') } });
    await http.post(`${URL}/${lancamentoB.id}/restore`).expect(404);
    const doB = await prisma.transaction.findUniqueOrThrow({ where: { id: lancamentoB.id } });
    expect(doB.deletedAt).toEqual(new Date('2099-01-01'));
    await prisma.transaction.update({ where: { id: lancamentoB.id }, data: { deletedAt: null, updatedAt: lancamentoB.updatedAt } });
  });
});
