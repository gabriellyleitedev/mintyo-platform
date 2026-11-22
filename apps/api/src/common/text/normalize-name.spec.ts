import { describe, expect, it } from 'vitest';
import { cleanName, normalizeName } from './normalize-name.js';

describe('normalizeName', () => {
  it.each([
    ['Aluguel', 'aluguel'],
    ['  Aluguél  ', 'aluguel'],
    ['ALUGUEL', 'aluguel'],
    ['Nubank   PJ', 'nubank pj'],
    ['Espécie', 'especie'],
  ])('"%s" -> "%s"', (entrada, esperado) => {
    expect(normalizeName(entrada)).toBe(esperado);
  });
});

describe('cleanName', () => {
  it('tira espaços sobrando e mantém acento e maiúsculas', () => {
    expect(cleanName('  Nubank   PJ ')).toBe('Nubank PJ');
    expect(cleanName('Espécie')).toBe('Espécie');
  });
});
