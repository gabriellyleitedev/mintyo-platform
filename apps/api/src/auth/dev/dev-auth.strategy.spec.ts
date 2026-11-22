import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { DevAuthStrategy } from './dev-auth.strategy.js';

const ID = '0193a5b0-0000-7000-8000-000000000001';

function bancoCom(usuario: { id: string } | null) {
  const findUnique = vi.fn().mockResolvedValue(usuario);
  return { prisma: { user: { findUnique } } as unknown as Pick<PrismaService, 'user'>, findUnique };
}

describe('DevAuthStrategy', () => {
  it('recusa produção mesmo se o env deixar passar', async () => {
    const { prisma, findUnique } = bancoCom({ id: ID });
    await expect(DevAuthStrategy.create('production', ID, prisma)).rejects.toThrow(/não pode ser usado em produção/);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('recusa DEV_USER_ID vazio', async () => {
    await expect(DevAuthStrategy.create('development', undefined, bancoCom({ id: ID }).prisma)).rejects.toThrow(
      /DEV_USER_ID não configurado/,
    );
  });

  it('recusa usuário que não existe no banco', async () => {
    await expect(DevAuthStrategy.create('development', ID, bancoCom(null).prisma)).rejects.toThrow(/não existe no banco/);
  });

  it('devolve sempre o usuário de teste', async () => {
    const estrategia = await DevAuthStrategy.create('test', ID, bancoCom({ id: ID }).prisma);
    await expect(estrategia.authenticate()).resolves.toEqual({ id: ID });
  });
});
