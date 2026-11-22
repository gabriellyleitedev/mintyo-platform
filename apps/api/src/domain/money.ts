/** Quantia em centavos (inteiro). R$ 15,90 = 1590 */
export type Cents = number;

/** Maior valor aceito em um lançamento: R$ 999.999.999,99 */
export const MAX_AMOUNT_CENTS: Cents = 99_999_999_999;

// O banco guarda BigInt; as contas usam number, que é exato até ~R$ 90 trilhões.
export function centsFromBigInt(value: bigint): Cents {
  const cents = Number(value);
  if (!Number.isSafeInteger(cents)) throw new RangeError(`Valor fora da faixa segura: ${value}`);
  return cents;
}
