import { describe, expect, it } from 'vitest';
import { enquadrar } from './enquadrar';

const tela = { width: 1440, height: 800 };

describe('enquadrar', () => {
  it('aproxima um bloco pequeno até o limite, sem deixar a tela com borda vazia', () => {
    const { escala, x, y } = enquadrar({ left: 1100, top: 20, width: 200, height: 50 }, tela);
    expect(escala).toBe(1.9);
    expect(x).toBeGreaterThanOrEqual(tela.width * (1 - escala));
    expect(x).toBeLessThanOrEqual(0);
    expect(y).toBeLessThanOrEqual(0);
  });

  it('não diminui a tela quando o bloco é maior que ela', () => {
    expect(enquadrar({ left: 0, top: 0, width: 1400, height: 900 }, tela).escala).toBe(1);
  });

  it('no celular aproxima pouco', () => {
    expect(enquadrar({ left: 20, top: 100, width: 100, height: 40 }, { width: 390, height: 800 }).escala).toBe(1.18);
  });
});
