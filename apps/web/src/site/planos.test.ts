import { describe, expect, it } from 'vitest';
import { PLANOS } from './textos';
import { linkDoPlano, planoDoLink } from './planos';

describe('plano no link', () => {
  it.each(PLANOS.itens)('$slug vai e volta pelo link', (plano) => {
    expect(planoDoLink(new URL(linkDoPlano(plano), 'https://x.dev').search)).toBe(plano);
  });

  it('link sem plano ou com plano inventado não escolhe nada', () => {
    expect(planoDoLink('')).toBeNull();
    expect(planoDoLink('?plano=vip')).toBeNull();
  });
});
