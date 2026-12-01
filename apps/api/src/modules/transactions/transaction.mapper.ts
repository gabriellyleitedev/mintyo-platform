import { centsFromBigInt } from '../../domain/money.js';
import type { Prisma } from '../../generated/prisma/client.js';

export const transactionInclude = {
  account: { select: { id: true, name: true } },
  category: { select: { id: true, name: true } },
  contact: { select: { id: true, name: true } },
} satisfies Prisma.TransactionInclude;

export type TransactionWithRefs = Prisma.TransactionGetPayload<{ include: typeof transactionInclude }>;

export interface TransactionResponse {
  id: string;
  type: TransactionWithRefs['type'];
  status: TransactionWithRefs['status'];
  amountCents: number;
  date: string;
  paymentMethod: TransactionWithRefs['paymentMethod'];
  description: string | null;
  origin: TransactionWithRefs['origin'];
  account: { id: string; name: string };
  category: { id: string; name: string };
  /** Cliente (entrada) ou fornecedor (saída) */
  contact: { id: string; name: string } | null;
  createdAt: Date;
  updatedAt: Date;
}

// A coluna é DATE: meia-noite UTC representa o dia do calendário, sem fuso.
export const toDbDate = (date: string) => new Date(`${date}T00:00:00Z`);

// Lista explícita do que sai: coluna nova no banco não vaza para a API sem querer.
export function toTransactionResponse(t: TransactionWithRefs): TransactionResponse {
  return {
    id: t.id,
    type: t.type,
    status: t.status,
    amountCents: centsFromBigInt(t.amountCents),
    date: t.date.toISOString().slice(0, 10),
    paymentMethod: t.paymentMethod,
    description: t.description,
    origin: t.origin,
    account: t.account,
    category: t.category,
    contact: t.contact,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}
