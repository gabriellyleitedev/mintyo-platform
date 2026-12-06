export type Cents = number;

export const MAX_AMOUNT_CENTS: Cents = 99_999_999_999;

export function centsFromBigInt(value: bigint): Cents {
  const cents = Number(value);
  if (!Number.isSafeInteger(cents)) throw new RangeError(`Valor fora da faixa segura: ${value}`);
  return cents;
}
