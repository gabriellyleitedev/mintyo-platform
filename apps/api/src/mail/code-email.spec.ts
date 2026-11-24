import { describe, expect, it } from 'vitest';
import { codeEmailHtml, codeEmailText } from './code-email.js';

const email = { firstName: 'Ana', title: 'Confirme seu e-mail', intro: 'Use o código.', code: '012345', notes: ['Vale por 15 minutos.'] };

describe('e-mail de código', () => {
  it('HTML e texto simples levam nome, código e avisos', () => {
    for (const corpo of [codeEmailHtml(email), codeEmailText(email)]) {
      expect(corpo).toContain('Olá, Ana!');
      expect(corpo).toContain('012345');
      expect(corpo).toContain('Vale por 15 minutos.');
    }
  });

  it('HTML digitado no nome não vira HTML no e-mail', () => {
    const html = codeEmailHtml({ ...email, firstName: '<a href="https://golpe.dev">clique</a>' });
    expect(html).not.toContain('<a ');
    expect(html).not.toContain('"https://golpe.dev"');
  });
});
