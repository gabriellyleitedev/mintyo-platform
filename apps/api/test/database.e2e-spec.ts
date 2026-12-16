import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient, type Prisma } from '../src/generated/prisma/client.js';

// Travas que o próprio banco garante, mesmo se a API tiver um bug.
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const sufixo = randomUUID().slice(0, 8);
const ana = { id: randomUUID(), email: `ana-${sufixo}@teste.dev` };
const bruno = { id: randomUUID(), email: `bruno-${sufixo}@teste.dev` };

async function criarUsuario({ id, email }: typeof ana) {
  await prisma.user.create({ data: { id, email, passwordHash: '!', firstName: 'Teste', lastName: 'Banco' } });
  const conta = await prisma.account.create({ data: { userId: id, name: 'Nubank', normalizedName: 'nubank' } });
  const categoria = await prisma.category.create({
    data: { userId: id, type: 'EXPENSE', name: 'Aluguel', normalizedName: 'aluguel' },
  });
  return { contaId: conta.id, categoriaId: categoria.id };
}

let daAna: Awaited<ReturnType<typeof criarUsuario>>;
let doBruno: Awaited<ReturnType<typeof criarUsuario>>;

function lancamento(dados: Partial<Prisma.TransactionUncheckedCreateInput> = {}): Prisma.TransactionUncheckedCreateInput {
  return {
    userId: ana.id,
    type: 'EXPENSE',
    status: 'COMPLETED',
    amountCents: 1500n,
    date: new Date('2026-11-21'),
    paymentMethod: 'PIX',
    accountId: daAna.contaId,
    categoryId: daAna.categoriaId,
    ...dados,
  };
}

beforeAll(async () => {
  daAna = await criarUsuario(ana);
  doBruno = await criarUsuario(bruno);
});

afterAll(async () => {
  const ids = [ana.id, bruno.id];
  await prisma.transaction.deleteMany({ where: { userId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
  await prisma.$disconnect();
});

describe('Banco de dados: unicidade por usuário', () => {
  it('recusa banco com o mesmo nome para o mesmo usuário', async () => {
    await expect(
      prisma.account.create({ data: { userId: ana.id, name: 'NUBANK', normalizedName: 'nubank' } }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('recusa categoria com o mesmo nome e tipo para o mesmo usuário', async () => {
    await expect(
      prisma.category.create({ data: { userId: ana.id, type: 'EXPENSE', name: 'aluguel', normalizedName: 'aluguel' } }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('aceita o mesmo nome de categoria em outro tipo', async () => {
    await expect(
      prisma.category.create({ data: { userId: ana.id, type: 'INCOME', name: 'Aluguel', normalizedName: 'aluguel' } }),
    ).resolves.toMatchObject({ type: 'INCOME' });
  });

  it('o nome de um usuário não bloqueia o outro', async () => {
    const contaBruno = await prisma.account.findUniqueOrThrow({ where: { id: doBruno.contaId } });
    expect(contaBruno.normalizedName).toBe('nubank');
  });
});

describe('Banco de dados: trava de dono', () => {
  it('aceita lançamento com banco e categoria do próprio usuário', async () => {
    await expect(prisma.transaction.create({ data: lancamento() })).resolves.toMatchObject({ amountCents: 1500n });
  });

  it('recusa lançamento da Ana com o banco do Bruno', async () => {
    await expect(prisma.transaction.create({ data: lancamento({ accountId: doBruno.contaId }) })).rejects.toMatchObject({
      code: 'P2003',
    });
  });

  it('recusa lançamento da Ana com a categoria do Bruno', async () => {
    await expect(prisma.transaction.create({ data: lancamento({ categoryId: doBruno.categoriaId }) })).rejects.toMatchObject({
      code: 'P2003',
    });
  });
});

describe('Banco de dados: valor do lançamento', () => {
  it.each([0n, -100n])('recusa valor %s', async (amountCents) => {
    await expect(prisma.transaction.create({ data: lancamento({ amountCents }) })).rejects.toThrow(
      /transactions_amountCents_positive/,
    );
  });
});

describe('Banco de dados: o mesmo movimento do extrato não entra duas vezes', () => {
  it('recusa o mesmo externalId na mesma conta, mesmo com o primeiro excluído', async () => {
    await prisma.transaction.create({ data: lancamento({ externalId: 'ofx-1', deletedAt: new Date() }) });
    await expect(prisma.transaction.create({ data: lancamento({ externalId: 'ofx-1' }) })).rejects.toMatchObject({ code: 'P2002' });
  });

  it('o mesmo externalId vale em outra conta e em outro usuário', async () => {
    const outra = await prisma.account.create({ data: { userId: ana.id, name: 'Itaú', normalizedName: 'itau' } });
    await expect(prisma.transaction.create({ data: lancamento({ externalId: 'ofx-1', accountId: outra.id }) })).resolves.toBeTruthy();
    await expect(
      prisma.transaction.create({ data: lancamento({ externalId: 'ofx-1', userId: bruno.id, accountId: doBruno.contaId, categoryId: doBruno.categoriaId }) }),
    ).resolves.toBeTruthy();
  });

  it('lançamentos manuais, sem externalId, podem ser iguais', async () => {
    await prisma.transaction.create({ data: lancamento() });
    await expect(prisma.transaction.create({ data: lancamento() })).resolves.toBeTruthy();
  });
});
