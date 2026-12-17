import { describe, expect, it } from 'vitest';
import { palavrasDoResultado } from './palavras';

describe('palavrasDoResultado', () => {
  it('empresa fala de lucro e prejuízo', () => {
    const p = palavrasDoResultado(false);
    expect(p.tela).toBe('Lucro');
    expect(p.cartao(false)).toBe('Prejuízo do mês');
    expect(p.margem(true, '32')).toContain('sobram R$ 32');
  });

  it('pessoa física fala de evolução, sem lucro, prejuízo nem derrota', () => {
    const p = palavrasDoResultado(true);
    expect(p.tela).toBe('Evolução');
    expect(p.cartao(true)).toBe(p.cartao(false));
    expect(p.saldoDoMes(true)).toBe('Você subiu');
    const texto = [p.tela, p.vazio, p.cartao(false), p.margem(false, '0'), p.saldoDoMes(false), p.investimentoFora].join(' ').toLowerCase();
    expect(texto).not.toMatch(/lucro|prejuízo|faltou|sobrou/);
  });
});
