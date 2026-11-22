import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.js';

const base = {
  NODE_ENV: 'development',
  CORS_ORIGINS: 'http://localhost:5173',
  AUTH_MODE: 'dev',
  DATABASE_URL: 'postgresql://treeyo:treeyo@localhost:5433/treeyo',
  DEV_USER_ID: '0193a5b0-0000-7000-8000-000000000001',
  JWT_SECRET: 'x'.repeat(32),
};

describe('validateEnv', () => {
  it('aceita uma configuração válida e aplica os padrões', () => {
    const env = validateEnv(base);
    expect(env.PORT).toBe(3000);
    expect(env.RATE_LIMIT_PER_MINUTE).toBe(100);
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:5173']);
  });

  it('separa várias origens do CORS', () => {
    const env = validateEnv({ ...base, CORS_ORIGINS: 'http://localhost:5173, https://treeyo.vercel.app' });
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:5173', 'https://treeyo.vercel.app']);
  });

  it('exige NODE_ENV (sem valor padrão)', () => {
    const semNodeEnv: Record<string, unknown> = { ...base };
    delete semNodeEnv.NODE_ENV;
    expect(() => validateEnv(semNodeEnv)).toThrow(/NODE_ENV/);
  });

  it('recusa AUTH_MODE=dev em produção', () => {
    expect(() => validateEnv({ ...base, NODE_ENV: 'production' })).toThrow(/AUTH_MODE=dev não é permitido em produção/);
  });

  it('exige DEV_USER_ID com AUTH_MODE=dev', () => {
    expect(() => validateEnv({ ...base, DEV_USER_ID: undefined })).toThrow(/DEV_USER_ID: obrigatório com AUTH_MODE=dev/);
  });

  it('dispensa DEV_USER_ID com AUTH_MODE=jwt', () => {
    expect(validateEnv({ ...base, AUTH_MODE: 'jwt', DEV_USER_ID: undefined }).AUTH_MODE).toBe('jwt');
  });

  it('exige JWT_SECRET com AUTH_MODE=jwt', () => {
    expect(() => validateEnv({ ...base, AUTH_MODE: 'jwt', JWT_SECRET: undefined })).toThrow(/JWT_SECRET: obrigatório com AUTH_MODE=jwt/);
  });

  it('recusa JWT_SECRET curto (menos de 32 caracteres)', () => {
    expect(() => validateEnv({ ...base, JWT_SECRET: 'curto' })).toThrow(/JWT_SECRET: precisa de ao menos 32 caracteres/);
  });

  it('aceita produção com AUTH_MODE=jwt', () => {
    expect(validateEnv({ ...base, NODE_ENV: 'production', AUTH_MODE: 'jwt' }).NODE_ENV).toBe('production');
  });

  it.each([
    ['AUTH_MODE desconhecido', { AUTH_MODE: 'admin' }],
    ['origem inválida', { CORS_ORIGINS: 'não-é-url' }],
    ['porta inválida', { PORT: 'abc' }],
    ['limite de pedidos zero', { RATE_LIMIT_PER_MINUTE: '0' }],
    ['DEV_USER_ID que não é UUID', { DEV_USER_ID: '123' }],
    ['DATABASE_URL ausente', { DATABASE_URL: undefined }],
    ['DATABASE_URL de outro banco', { DATABASE_URL: 'mysql://treeyo:treeyo@localhost:3306/treeyo' }],
  ])('recusa %s', (_caso, alteracao) => {
    expect(() => validateEnv({ ...base, ...alteracao })).toThrow(/Configuração inválida/);
  });
});
