import { beforeEach, describe, expect, it } from 'vitest';
import { esquecerAbertura, jaMostrou, marcarMostrou } from '@/site/componentes/sessaoAbertura';

describe('sessaoAbertura', () => {
  beforeEach(() => sessionStorage.clear());

  it('só considera mostrada depois de marcar', () => {
    expect(jaMostrou('a')).toBe(false);
    marcarMostrou('a');
    expect(jaMostrou('a')).toBe(true);
  });

  it('esquecer faz a abertura voltar a aparecer', () => {
    marcarMostrou('a');
    esquecerAbertura('a');
    expect(jaMostrou('a')).toBe(false);
  });
});
