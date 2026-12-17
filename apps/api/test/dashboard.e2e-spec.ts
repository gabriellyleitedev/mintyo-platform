import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { todayIn } from '../src/domain/dates.js';
import { PrismaClient, type Prisma } from '../src/generated/prisma/client.js';
import type { AiCenter } from '../src/domain/ai-center.js';
import type { Forecast } from '../src/domain/forecast.js';
import type { JourneyResponse, Overview, ResultResponse } from '../src/modules/dashboard/dashboard.service.js';
import { ORIGEM_LIBERADA, carregarApp } from './support/app.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const URL = '/api/v1/dashboard/overview';
const HOJE = '2026-11-17';

const sufixo = randomUUID().slice(0, 8);
const A = { id: randomUUID(), email: `a-${sufixo}@teste.dev` };
const B = { id: randomUUID(), email: `b-${sufixo}@teste.dev` };

type Lancamento = Pick<Prisma.TransactionCreateManyInput, 'type' | 'status' | 'amountCents' | 'date' | 'deletedAt'>;

async function criarUsuario({ id, email }: typeof A, lancamentos: Lancamento[]) {
  await prisma.user.create({
    data: {
      id, email, passwordHash: '!', firstName: 'Teste', lastName: 'Painel',
    },
  });
  const conta = await prisma.account.create({ data: { userId: id, name: 'Banco', normalizedName: 'banco' } });
  const categorias = Object.fromEntries(
    await Promise.all(
      (['INCOME', 'EXPENSE', 'INVESTMENT'] as const).map(async (type) => {
        const c = await prisma.category.create({ data: { userId: id, type, name: type, normalizedName: type.toLowerCase() } });
        return [type, c.id] as const;
      }),
    ),
  );
  await prisma.transaction.createMany({
    data: lancamentos.map((l, i) => ({
      ...l, userId: id, paymentMethod: 'PIX', accountId: conta.id, categoryId: categorias[l.type],
      createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, i)),
    })),
  });
}

const dia = (iso: string) => new Date(`${iso}T00:00:00Z`);
const l = (type: Lancamento['type'], amountCents: number, date: string, extra: Partial<Lancamento> = {}): Lancamento => ({
  type, status: 'COMPLETED', amountCents: BigInt(amountCents), date: dia(date), ...extra,
});

let app: INestApplication<Server>;
let overview: Overview;

beforeAll(async () => {
  await criarUsuario(
    A,
    [
      l('INCOME', 100000, '2026-10-30'),
      l('INCOME', 50050, '2026-11-05'),
      l('EXPENSE', 20025, '2026-11-10'),
      l('INVESTMENT', 30000, '2026-11-12'),
      l('EXPENSE', 99900, '2026-11-15', { status: 'PENDING' }),
      l('INVESTMENT', 5000, '2026-11-20', { status: 'PENDING' }),
      l('INCOME', 777700, '2026-11-16', { deletedAt: new Date() }), // apagado: não conta
    ],
  );
  await criarUsuario(B, [
    l('INCOME', 9_999_999, '2026-11-10'),
    l('EXPENSE', 8_888_888, '2026-11-17', { status: 'PENDING' }),
    l('INVESTMENT', 7_777_777, '2026-11-01'),
  ]);

  app = await carregarApp({ NODE_ENV: 'test', AUTH_MODE: 'dev', DEV_USER_ID: A.id, CORS_ORIGINS: ORIGEM_LIBERADA });
  overview = (await request(app.getHttpServer()).get(URL).query({ date: HOJE }).expect(200)).body as Overview;
});

afterAll(async () => {
  await app?.close();
  const ids = [A.id, B.id];
  await prisma.transaction.deleteMany({ where: { userId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
  await prisma.$disconnect();
});

describe('GET /dashboard/overview', () => {
  it('saldo, variação e totais do mês (mesmos números do front)', () => {
    expect(overview).toMatchObject({
      date: HOJE,
      hasTransactions: true,
      balance: 100025,
      monthChange: 25,
      month: { income: 50050, expenses: 20025, investments: 30000, result: 30025 },
    });
  });

  it('série de 30 dias terminando hoje', () => {
    const serie = overview.balanceSeries;
    expect(serie).toHaveLength(30);
    expect(serie.at(-1)).toEqual({ date: HOJE, balance: 100025, movement: 0 });
    expect(serie.find((p) => p.date === '2026-11-10')).toEqual({ date: '2026-11-10', balance: 130025, movement: -20025 });
    expect(serie.find((p) => p.date === '2026-11-12')).toEqual({ date: '2026-11-12', balance: 100025, movement: -30000 });
  });

  it('pendências por urgência com os lançamentos completos', () => {
    expect(overview.pending.overdue).toMatchObject({ total: 99900, items: [{ date: '2026-11-15', type: 'EXPENSE' }] });
    expect(overview.pending.dueToday).toEqual({ items: [], total: 0 });
    expect(overview.pending.next7Days).toMatchObject({ total: 5000, items: [{ date: '2026-11-20', type: 'INVESTMENT' }] });
    expect(overview.pending.overdue.items[0]).toHaveProperty('category.name', 'EXPENSE');
  });

  it('semana de segunda a domingo e a anterior, sem investimento e sem dados do B', () => {
    expect(overview.week.current).toMatchObject({ start: '2026-11-16', end: '2026-11-22', income: 0, expenses: 0, plannedExpenses: 0 });
    expect(overview.week.previous).toMatchObject({ start: '2026-11-09', income: 0, expenses: 20025, result: -20025, plannedExpenses: 99900 });
  });

  it('últimos 4 lançamentos até hoje, do mais recente para o mais antigo', () => {
    expect(overview.recent.map((t) => [t.date, t.amountCents])).toEqual([
      ['2026-11-15', 99900],
      ['2026-11-12', 30000],
      ['2026-11-10', 20025],
      ['2026-11-05', 50050],
    ]);
  });

  it('sem data usa hoje no fuso do usuário', async () => {
    const resposta = await request(app.getHttpServer()).get(URL).expect(200);
    expect((resposta.body as Overview).date).toBe(todayIn('America/Sao_Paulo'));
  });

  it.each(['2026-02-30', '17/11/2026', 'hoje'])('recusa data "%s" com 400', async (date) => {
    await request(app.getHttpServer()).get(URL).query({ date }).expect(400);
  });
});

describe('GET /dashboard/result', () => {
  const RESULT = '/api/v1/dashboard/result';
  const pedir = (query: Record<string, string> = {}) => request(app.getHttpServer()).get(RESULT).query(query);

  it('só o pago do mês, por categoria, sem apagados, pendentes nem dados de outro usuário', async () => {
    const r = (await pedir({ month: '2026-11' }).expect(200)).body as ResultResponse;
    expect(r).toMatchObject({
      month: '2026-11',
      income: { total: 50050, byCategory: [{ category: 'INCOME', amount: 50050 }] },
      expenses: { total: 20025, byCategory: [{ category: 'EXPENSE', amount: 20025 }] },
      investments: 30000,
      result: 30025,
      previous: { month: '2026-10', income: 100000, expenses: 0, result: 100000 },
      change: { income: -49.95, expenses: null },
      firstMonth: '2026-10',
    });
    expect(r.marginPercent).toBeCloseTo(59.99, 2);
  });

  it('sem mês usa o mês de hoje no fuso do usuário', async () => {
    const r = (await pedir().expect(200)).body as ResultResponse;
    expect(r.month).toBe(todayIn('America/Sao_Paulo').slice(0, 7));
    expect(r.currentMonth).toBe(r.month);
  });

  it.each(['2026-13', '2026-1', '11/2026', 'hoje'])('recusa mês "%s" com 400', async (month) => {
    await pedir({ month }).expect(400);
  });
});

describe('GET /dashboard/journey', () => {
  it('jornada da A até hoje, sem apagados nem dados do B', async () => {
    const { journey } = (await request(app.getHttpServer()).get('/api/v1/dashboard/journey').expect(200)).body as JourneyResponse;
    expect(journey).toMatchObject({ start: '2026-10-30', startBalance: 100000, balance: 100025, growth: 25 });
    expect(journey?.months.slice(0, 2).map((m) => [m.month, m.result, m.endBalance])).toEqual([
      ['2026-10', 100000, 100000],
      ['2026-11', 30025, 100025],
    ]);
    expect(journey?.milestones[0]).toEqual({ kind: 'start', reached: '2026-10', target: null });
  });
});

describe('GET /dashboard/forecast', () => {
  const pedir = (query: Record<string, string> = {}) => request(app.getHttpServer()).get('/api/v1/dashboard/forecast').query(query);

  it('saldo dia a dia da A, com as pendências atrasadas entrando amanhã', async () => {
    const f = (await pedir({ days: '30' }).expect(200)).body as Forecast;
    expect(f).toMatchObject({ horizon: 30, balance: 100025 });
    expect(f.days).toHaveLength(30);
    expect(f.items.map((i) => [i.amount, i.certainty, i.overdue])).toEqual([
      [99900, 'confirmed', true],
      [5000, 'confirmed', true],
    ]);
    expect(f.alerts[0]).toMatchObject({ kind: 'overdue', title: '2 pendências atrasadas' });
  });

  it('sem days usa 90', async () => {
    expect(((await pedir().expect(200)).body as Forecast).horizon).toBe(90);
  });

  it.each(['45', '0', 'muito'])('recusa days "%s" com 400', async (days) => {
    await pedir({ days }).expect(400);
  });
});

describe('GET /dashboard/ai-center', () => {
  const pedir = () => request(app.getHttpServer()).get('/api/v1/dashboard/ai-center');

  it('o que a IA lançou é só da A; a origem não muda depois', async () => {
    const [conta, categoria] = await Promise.all([
      prisma.account.findFirstOrThrow({ where: { userId: A.id } }),
      prisma.category.findFirstOrThrow({ where: { userId: A.id, type: 'EXPENSE' } }),
    ]);
    const contaB = await prisma.account.findFirstOrThrow({ where: { userId: B.id } });
    const categoriaB = await prisma.category.findFirstOrThrow({ where: { userId: B.id, type: 'EXPENSE' } });
    await prisma.transaction.create({
      data: {
        userId: B.id, type: 'EXPENSE', status: 'COMPLETED', amountCents: 123n, date: dia(HOJE),
        paymentMethod: 'PIX', accountId: contaB.id, categoryId: categoriaB.id, origin: 'ASSISTANT',
      },
    });

    const criado = await request(app.getHttpServer())
      .post('/api/v1/transactions')
      .send({
        type: 'EXPENSE', status: 'COMPLETED', amountCents: 4500, date: todayIn('America/Sao_Paulo'),
        paymentMethod: 'PIX', accountId: conta.id, categoryId: categoria.id, origin: 'ASSISTANT',
      })
      .expect(201);
    const { id, origin } = criado.body as { id: string; origin: string };
    expect(origin).toBe('ASSISTANT');

    await request(app.getHttpServer()).patch(`/api/v1/transactions/${id}`).send({ origin: 'MANUAL' }).expect(400);

    const c = (await pedir().expect(200)).body as AiCenter;
    expect(c.done).toMatchObject({ count: 1, expenses: 4500, allTime: 1 });
    expect(c.done.recent.map((d) => d.id)).toEqual([id]);
  });

  it('esperando aprovação: as pendências da A, nada do B', async () => {
    const c = (await pedir().expect(200)).body as AiCenter;
    expect(c.approvals.map((a) => a.amount).sort((a, b) => a - b)).toEqual([5000, 99900]);
    expect(c.approvals.every((a) => a.daysLate > 0)).toBe(true);
  });
});

describe('filtro por conta', () => {
  const saldo = async (accounts?: string) => ((await request(app.getHttpServer()).get(URL).query({ date: HOJE, ...(accounts && { accounts }) }).expect(200)).body as Overview).balance;
  let banco: string;
  let outra: string;

  beforeAll(async () => {
    banco = (await prisma.account.findFirstOrThrow({ where: { userId: A.id, normalizedName: 'banco' } })).id;
    const categoria = await prisma.category.findFirstOrThrow({ where: { userId: A.id, type: 'INCOME' } });
    outra = (await prisma.account.create({ data: { userId: A.id, name: 'Cartão', normalizedName: 'cartao' } })).id;
    await prisma.transaction.create({
      data: { userId: A.id, accountId: outra, categoryId: categoria.id, type: 'INCOME', status: 'COMPLETED', amountCents: 7700n, date: dia('2026-11-10'), paymentMethod: 'PIX' },
    });
  });

  it('sem filtro soma tudo, e com o id da conta só aquela', async () => {
    const tudo = await saldo();
    expect(await saldo(banco)).toBe(tudo - 7700);
    expect(await saldo(outra)).toBe(7700);
    expect(await saldo(`${banco},${outra}`)).toBe(tudo);
  });

  it('id de conta de outra pessoa não traz nada e id inválido é recusado', async () => {
    const dele = (await prisma.account.findFirstOrThrow({ where: { userId: B.id } })).id;
    expect(await saldo(dele)).toBe(0);
    await request(app.getHttpServer()).get(URL).query({ accounts: 'nao-e-id' }).expect(400);
  });
});
