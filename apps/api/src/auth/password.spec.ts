import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password.js';

describe('senha (scrypt)', () => {
  it('confere a senha certa e recusa a errada', async () => {
    const hash = await hashPassword('Senha forte 123');
    expect(hash).toMatch(/^scrypt\$131072\$8\$1\$/);
    await expect(verifyPassword('Senha forte 123', hash)).resolves.toBe(true);
    await expect(verifyPassword('senha forte 123', hash)).resolves.toBe(false);
  });

  it('a mesma senha gera hashes diferentes (sal aleatório)', async () => {
    expect(await hashPassword('igual-igual')).not.toBe(await hashPassword('igual-igual'));
  });

  it('recusa hash em formato desconhecido', async () => {
    await expect(verifyPassword('x', '!')).resolves.toBe(false);
  });
});

describe('fila de senhas', () => {
  it('atende vários de uma vez, um por vez, e recusa quando a fila enche', async () => {
    const stored = await hashPassword('senha-boa-123');
    const pedidos = Array.from({ length: 30 }, () => verifyPassword('senha-boa-123', stored).then(() => 'ok', (e: Error) => e.constructor.name));
    const resultados = await Promise.all(pedidos);
    expect(resultados.filter((r) => r === 'ok').length).toBeGreaterThanOrEqual(16);
    expect(resultados).toContain('ServiceUnavailableException');
  }, 60_000);
});
