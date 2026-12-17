import { describe, expect, it } from 'vitest';
import { ehIOS } from './plataforma';

describe('ehIOS', () => {
  it('reconhece iPhone e iPad', () => {
    expect(ehIOS('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/605.1.15', 'iPhone', 5)).toBe(true);
    expect(ehIOS('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) Safari/605.1.15', 'iPad', 5)).toBe(true);
  });

  it('reconhece iPad que se apresenta como Mac, só com tela de toque', () => {
    expect(ehIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', 'MacIntel', 5)).toBe(true);
  });

  it('não confunde Mac de verdade nem Android', () => {
    expect(ehIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', 'MacIntel', 0)).toBe(false);
    expect(ehIOS('Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile Safari/537.36', 'Linux armv8l', 5)).toBe(false);
  });
});
