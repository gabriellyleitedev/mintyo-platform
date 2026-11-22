import { describe, expect, it } from 'vitest';
import { MAX_AMOUNT_CENTS, centsFromBigInt } from './money.js';

describe('centsFromBigInt', () => {
  it('converte o BigInt do banco sem perder centavos', () => {
    expect(centsFromBigInt(150050n)).toBe(150050);
    expect(centsFromBigInt(BigInt(MAX_AMOUNT_CENTS))).toBe(MAX_AMOUNT_CENTS);
  });

  it('recusa valor que o number não representa com exatidão', () => {
    expect(() => centsFromBigInt(2n ** 53n + 1n)).toThrow(RangeError);
  });
});
