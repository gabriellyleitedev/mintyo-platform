import { describe, expect, it } from 'vitest';
import { base64DePcm, floatDeBase64, paraPcm16 } from './aoVivo';

describe('áudio da voz ao vivo', () => {
  it('reduz de 48 kHz para 16 kHz pela média e limita os picos', () => {
    const entrada = new Float32Array([0.3, 0.3, 0.3, -1, -1, -1, 2, 2, 2]);
    expect([...paraPcm16(entrada, 48_000)]).toEqual([Math.trunc(0.3 * 0x7fff), -0x8000, 0x7fff]);
  });

  it('ida e volta em base64 mantém o som (16 bits little-endian)', () => {
    const pcm = new Int16Array([0, 16384, -16384, 32767, -32768]);
    expect([...floatDeBase64(base64DePcm(pcm))]).toEqual([0, 0.5, -0.5, 32767 / 32768, -1]);
  });

  it('pedaço vazio vira áudio vazio', () => {
    expect(floatDeBase64('').length).toBe(0);
    expect(paraPcm16(new Float32Array(2), 48_000).length).toBe(0);
  });
});
