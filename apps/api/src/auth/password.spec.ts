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
