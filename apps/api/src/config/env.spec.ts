import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.js';

const base = {
  NODE_ENV: 'development',
  CORS_ORIGINS: 'http://localhost:5173',
  AUTH_MODE: 'dev',
};

describe('validateEnv', () => {
  it('aceita uma configuração válida e aplica os padrões', () => {
    const env = validateEnv(base);
    expect(env.PORT).toBe(3000);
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

  it('aceita produção com AUTH_MODE=jwt', () => {
    expect(validateEnv({ ...base, NODE_ENV: 'production', AUTH_MODE: 'jwt' }).NODE_ENV).toBe('production');
  });

  it.each([
    ['AUTH_MODE desconhecido', { AUTH_MODE: 'admin' }],
    ['origem inválida', { CORS_ORIGINS: 'não-é-url' }],
    ['porta inválida', { PORT: 'abc' }],
  ])('recusa %s', (_caso, alteracao) => {
    expect(() => validateEnv({ ...base, ...alteracao })).toThrow(/Configuração inválida/);
  });
});
