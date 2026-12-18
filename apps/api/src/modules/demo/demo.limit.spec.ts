import { describe, expect, it } from 'vitest';
import { LimiteDiario } from './demo.limit.js';

describe('limite diário da demonstração', () => {
  it('para no teto do dia, mesmo trocando de visitante', () => {
    const limite = new LimiteDiario(2);
    expect(limite.consumir('a', '2026-01-01')).toBe(true);
    expect(limite.consumir('b', '2026-01-01')).toBe(true);
    expect(limite.consumir('c', '2026-01-01')).toBe(false);
    expect(limite.consumir('c', '2026-01-02')).toBe(true);
  });

  it('cada visitante tem no máximo 30 por dia', () => {
    const limite = new LimiteDiario(100);
    for (let i = 0; i < 30; i++) expect(limite.consumir('a', '2026-01-01')).toBe(true);
    expect(limite.consumir('a', '2026-01-01')).toBe(false);
    expect(limite.consumir('b', '2026-01-01')).toBe(true);
  });
});
