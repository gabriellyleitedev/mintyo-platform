import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import type { Env } from '../config/env.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createAuthStrategy } from './auth.module.js';
import { JwtAuthStrategy } from './jwt-auth.strategy.js';

const ANA_ID = '0193a5b0-0000-7000-8000-000000000001';

function config(env: Partial<Env>) {
  return { get: (chave: keyof Env) => env[chave] } as unknown as ConfigService<Env, true>;
}

describe('createAuthStrategy', () => {
  it('com AUTH_MODE=jwt não usa o usuário de teste nem consulta o banco', async () => {
    const findUnique = vi.fn();
    const prisma = { user: { findUnique } } as unknown as PrismaService;

    const estrategia = await createAuthStrategy(config({ AUTH_MODE: 'jwt', NODE_ENV: 'production', DEV_USER_ID: ANA_ID }), prisma);

    expect(estrategia).toBeInstanceOf(JwtAuthStrategy);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('com AUTH_MODE=dev usa o usuário de teste', async () => {
    const prisma = { user: { findUnique: vi.fn().mockResolvedValue({ id: ANA_ID }) } } as unknown as PrismaService;
    const estrategia = await createAuthStrategy(config({ AUTH_MODE: 'dev', NODE_ENV: 'development', DEV_USER_ID: ANA_ID }), prisma);
    await expect(estrategia.authenticate({} as never)).resolves.toEqual({ id: ANA_ID });
  });
});
