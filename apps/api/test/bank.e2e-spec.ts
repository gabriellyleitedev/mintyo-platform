import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { ORIGEM_LIBERADA, carregarApp } from './support/app.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const sufixo = randomUUID().slice(0, 8);
const dona = { id: randomUUID(), email: `banco-a-${sufixo}@teste.dev` };
const outra = { id: randomUUID(), email: `banco-b-${sufixo}@teste.dev` };
const item = randomUUID();
let app: INestApplication<Server>;
let usuario = dona.id;
const http = () => request(app.getHttpServer());

const contas = [{ id: 'conta-itau', type: 'BANK', subtype: 'CHECKING_ACCOUNT', name: 'itau', balance: 100.5, itemId: item }, { id: 'cartao', type: 'CREDIT', subtype: 'CREDIT_CARD', name: 'platinum', balance: 10, itemId: item, creditData: { balanceDueDate: '2099-01-10T00:00:00.000Z' } }];
const movimentos = [
  { id: 't1', description: 'Mercado', amount: -50, date: '2026-12-10T00:00:00.000Z', type: 'DEBIT', status: 'POSTED', currencyCode: 'BRL', operationType: 'PIX', category: 'Groceries' },
  { id: 't2', description: 'Resgate', amount: 200, date: '2026-12-11T00:00:00.000Z', type: 'CREDIT', status: 'POSTED', currencyCode: 'BRL', operationType: 'RESGATE_APLIC_FINANCEIRA' },
];
const compras = [
  { id: 'c1', description: 'Loja', amount: 120, date: '2026-12-05T00:00:00.000Z', type: 'DEBIT', status: 'POSTED', currencyCode: 'BRL', category: 'Shopping', creditCardMetadata: { installmentNumber: 1, totalInstallments: 2 } },
  { id: 'c2', description: 'Loja', amount: 120, date: '2099-01-05T00:00:00.000Z', type: 'DEBIT', status: 'POSTED', currencyCode: 'BRL', category: 'Shopping', creditCardMetadata: { installmentNumber: 2, totalInstallments: 2 } },
  { id: 'c3', description: 'Pagamento da fatura', amount: -300, date: '2026-12-08T00:00:00.000Z', type: 'CREDIT', status: 'POSTED', currencyCode: 'BRL', category: 'Credit card payment' },
];
const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body)));

beforeAll(async () => {
  vi.stubGlobal('fetch', (url: string) => {
    if (url.endsWith('/auth')) return json({ apiKey: 'chave' });
    if (url.includes('/accounts?')) return json({ results: contas });
    return json({ results: url.includes('accountId=cartao') ? compras : movimentos, next: null });
  });
  for (const { id, email } of [dona, outra]) await prisma.user.create({ data: { id, email, passwordHash: '!', firstName: 'Teste', lastName: 'Banco' } });
  app = await carregarApp({
    NODE_ENV: 'test', AUTH_MODE: 'dev', DEV_USER_ID: dona.id, CORS_ORIGINS: ORIGEM_LIBERADA,
    PLUGGY_CLIENT_ID: 'i'.repeat(24), PLUGGY_CLIENT_SECRET: 's'.repeat(24), PLUGGY_ITEM_IDS: item, PLUGGY_OWNER_EMAIL: dona.email,
  });
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await app?.close();
  await prisma.user.deleteMany({ where: { id: { in: [dona.id, outra.id] } } });
  await prisma.$disconnect();
});

describe('Banco pela Pluggy', () => {
  it('a prévia mostra o que entraria e não grava nada', async () => {
    const r = await http().post('/api/v1/bank/preview').expect(200);
    expect((r.body as { accounts: unknown[] }).accounts).toEqual([
      { name: 'Itaú', kind: 'BANK', isNew: true, balanceCents: 10050, upcoming: 0, newEntries: 2, alreadyImported: 0, openingCents: 4950 },
      { name: 'Itaú cartão', kind: 'CREDIT_CARD', isNew: true, balanceCents: null, upcoming: 1, newEntries: 3, alreadyImported: 0, openingCents: null },
    ]);
    expect(await prisma.transaction.count({ where: { userId: dona.id } })).toBe(0);
  });

  it('sincroniza: cria a conta, o saldo inicial e marca o resgate como transferência', async () => {
    expect((await http().post('/api/v1/bank/sync').expect(200)).body).toEqual({ imported: 6 });
    const rows = await prisma.transaction.findMany({ where: { userId: dona.id, account: { kind: 'BANK' } }, orderBy: { date: 'asc' } });
    expect(rows.map((t) => [t.externalId, t.type, Number(t.amountCents), t.transfer])).toEqual([
      ['pluggy:conta-itau:abertura', 'EXPENSE', 4950, true],
      ['pluggy:t1', 'EXPENSE', 5000, false],
      ['pluggy:t2', 'INCOME', 20000, true],
      ['pluggy:cartao:fatura', 'EXPENSE', 1000, true],
    ]);
    const categorias = await prisma.category.findMany({ where: { userId: dona.id }, select: { name: true } });
    expect(categorias.map((c) => c.name).sort()).toEqual(['Compras', 'Fatura do cartão', 'Fatura do cartão', 'Mercado', 'Outros', 'Saldo inicial']);
    const saldo = rows.filter((t) => t.status === 'COMPLETED').reduce((s, t) => s + (t.type === 'INCOME' ? 1 : -1) * Number(t.amountCents), 0);
    expect(saldo).toBe(10050);
  });

  it('sincronizar de novo não duplica nem recria o saldo inicial', async () => {
    expect((await http().post('/api/v1/bank/sync').expect(200)).body).toEqual({ imported: 0 });
    expect(await prisma.transaction.count({ where: { userId: dona.id } })).toBe(7);
    const r = await http().post('/api/v1/bank/preview').expect(200);
    expect((r.body as { accounts: unknown[] }).accounts[0]).toMatchObject({ isNew: false, newEntries: 0, alreadyImported: 2, openingCents: null });
  });

  it('o cartão vira uma conta própria, com a parcela futura a pagar e a fatura paga como transferência', async () => {
    const cartao = await prisma.account.findFirstOrThrow({ where: { userId: dona.id, kind: 'CREDIT_CARD' } });
    expect(cartao.name).toBe('Itaú cartão');
    const rows = await prisma.transaction.findMany({ where: { accountId: cartao.id }, orderBy: { date: 'asc' } });
    expect(rows.map((t) => [t.externalId, t.type, t.status, Number(t.amountCents), t.transfer, t.description])).toEqual([
      ['pluggy:c1', 'EXPENSE', 'COMPLETED', 12000, false, 'Loja (1/2)'],
      ['pluggy:c3', 'INCOME', 'COMPLETED', 30000, true, 'Pagamento da fatura'],
      ['pluggy:c2', 'EXPENSE', 'PENDING', 12000, false, 'Loja (2/2)'],
    ]);
  });

  it('outra conta não enxerga nem usa o banco da dona', async () => {
    usuario = outra.id;
    await prisma.$disconnect();
    await app.close();
    app = await carregarApp({ NODE_ENV: 'test', AUTH_MODE: 'dev', DEV_USER_ID: usuario, CORS_ORIGINS: ORIGEM_LIBERADA });
    expect((await http().get('/api/v1/bank/status').expect(200)).body).toEqual({ connected: false });
    await http().post('/api/v1/bank/preview').expect(404);
    await http().post('/api/v1/bank/sync').expect(404);
    expect(await new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) }).transaction.count({ where: { userId: outra.id } })).toBe(0);
  });
});
