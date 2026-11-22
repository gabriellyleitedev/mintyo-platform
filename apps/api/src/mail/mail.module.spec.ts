import { describe, expect, it } from 'vitest';
import { createMailer } from './mail.module.js';
import { ConsoleMailer } from './mailer.js';

describe('createMailer', () => {
  it('fora de produção escreve o e-mail no terminal', () => {
    expect(createMailer('development')).toBeInstanceOf(ConsoleMailer);
    expect(createMailer('test')).toBeInstanceOf(ConsoleMailer);
  });

  it('recusa subir em produção sem provedor de e-mail', () => {
    expect(() => createMailer('production')).toThrow(/provedor de e-mail/);
  });
});
