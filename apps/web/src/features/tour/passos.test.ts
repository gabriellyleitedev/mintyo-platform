import { beforeEach, describe, expect, it, vi } from 'vitest';
import { esquecerTour, marcarTourVisto, tourVisto } from './passos';

describe('tour visto', () => {
  beforeEach(() => {
    const guardado: Record<string, string> = {};
    Object.defineProperties(guardado, {
      getItem: { value: (k: string) => guardado[k] ?? null },
      setItem: { value: (k: string, v: string) => { guardado[k] = v; } },
      removeItem: { value: (k: string) => { delete guardado[k]; } },
    });
    vi.stubGlobal('localStorage', guardado);
  });

  it('vale por página e por pessoa', () => {
    marcarTourVisto('ana', '/hoje');
    expect(tourVisto('ana', '/hoje')).toBe(true);
    expect(tourVisto('ana', '/contas')).toBe(false);
    expect(tourVisto('bia', '/hoje')).toBe(false);
  });

  it('esquecer apaga todas as páginas só daquela pessoa', () => {
    marcarTourVisto('ana', '/hoje');
    marcarTourVisto('ana', '/contas');
    marcarTourVisto('bia', '/hoje');
    esquecerTour('ana');
    expect(tourVisto('ana', '/hoje')).toBe(false);
    expect(tourVisto('ana', '/contas')).toBe(false);
    expect(tourVisto('bia', '/hoje')).toBe(true);
  });
});
