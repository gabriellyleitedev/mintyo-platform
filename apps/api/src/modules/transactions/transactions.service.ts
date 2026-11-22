import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { centsFromBigInt } from '../../domain/money.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { TransactionType } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { CreateTransactionDto } from './dto/create-transaction.dto.js';
import type { ListTransactionsQuery } from './dto/list-transactions.query.js';
import type { UpdateTransactionDto } from './dto/update-transaction.dto.js';

const include = {
  account: { select: { id: true, name: true } },
  category: { select: { id: true, name: true } },
} satisfies Prisma.TransactionInclude;

type TransactionWithRefs = Prisma.TransactionGetPayload<{ include: typeof include }>;

export interface TransactionResponse {
  id: string;
  type: TransactionWithRefs['type'];
  status: TransactionWithRefs['status'];
  amountCents: number;
  date: string;
  paymentMethod: TransactionWithRefs['paymentMethod'];
  description: string | null;
  account: { id: string; name: string };
  category: { id: string; name: string };
  createdAt: Date;
  updatedAt: Date;
}

export interface TransactionPage {
  items: TransactionResponse[];
  total: number;
  page: number;
  pageSize: number;
}

// A coluna é DATE: meia-noite UTC representa o dia do calendário, sem fuso.
const toDbDate = (date: string) => new Date(`${date}T00:00:00Z`);

// Lista explícita do que sai: coluna nova no banco não vaza para a API sem querer.
function toResponse(t: TransactionWithRefs): TransactionResponse {
  return {
    id: t.id,
    type: t.type,
    status: t.status,
    amountCents: centsFromBigInt(t.amountCents),
    date: t.date.toISOString().slice(0, 10),
    paymentMethod: t.paymentMethod,
    description: t.description,
    account: t.account,
    category: t.category,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateTransactionDto): Promise<TransactionResponse> {
    await this.checkReferences(userId, dto.type, dto.accountId, dto.categoryId);
    const created = await this.prisma.transaction.create({
      data: { ...dto, userId, amountCents: BigInt(dto.amountCents), date: toDbDate(dto.date), description: dto.description || null },
      include,
    });
    return toResponse(created);
  }

  async list(userId: string, query: ListTransactionsQuery): Promise<TransactionPage> {
    const { from, to, page, pageSize, ...filters } = query;
    if (from && to && from > to) throw new BadRequestException('from precisa ser igual ou anterior a to');

    const where: Prisma.TransactionWhereInput = {
      ...filters,
      userId,
      deletedAt: null,
      date: { gte: from ? toDbDate(from) : undefined, lte: to ? toDbDate(to) : undefined },
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({
        where,
        include,
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.transaction.count({ where }),
    ]);
    return { items: items.map(toResponse), total, page, pageSize };
  }

  async findOne(userId: string, id: string): Promise<TransactionResponse> {
    return toResponse(await this.findOwned(userId, id));
  }

  async update(userId: string, id: string, dto: UpdateTransactionDto): Promise<TransactionResponse> {
    const current = await this.findOwned(userId, id);
    if (dto.type || dto.accountId || dto.categoryId) {
      await this.checkReferences(userId, dto.type ?? current.type, dto.accountId ?? current.accountId, dto.categoryId ?? current.categoryId);
    }

    const { amountCents, date, description, ...rest } = dto;
    const updated = await this.prisma.transaction
      .update({
        where: { id, userId, deletedAt: null },
        data: {
          ...rest,
          amountCents: amountCents === undefined ? undefined : BigInt(amountCents),
          date: date === undefined ? undefined : toDbDate(date),
          description: description === undefined ? undefined : description || null,
        },
        include,
      })
      .catch((error: unknown) => {
        // Apagado entre a leitura e a gravação (P2025 = registro não encontrado)
        if ((error as { code?: string }).code === 'P2025') throw new NotFoundException('Lançamento não encontrado');
        throw error;
      });
    return toResponse(updated);
  }

  // Exclusão lógica: o lançamento some das listas, mas fica no banco para auditoria.
  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.transaction.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (count === 0) throw new NotFoundException('Lançamento não encontrado');
  }

  // Lançamento de outro usuário responde 404, igual a um que não existe: não revela que ele existe.
  private async findOwned(userId: string, id: string): Promise<TransactionWithRefs> {
    const transaction = await this.prisma.transaction.findFirst({ where: { id, userId, deletedAt: null }, include });
    if (!transaction) throw new NotFoundException('Lançamento não encontrado');
    return transaction;
  }

  private async checkReferences(userId: string, type: TransactionType, accountId: string, categoryId: string) {
    const [account, category] = await Promise.all([
      this.prisma.account.findFirst({ where: { id: accountId, userId }, select: { id: true } }),
      this.prisma.category.findFirst({ where: { id: categoryId, userId }, select: { type: true } }),
    ]);
    if (!account) throw new BadRequestException('Banco não encontrado');
    if (!category) throw new BadRequestException('Categoria não encontrada');
    if (category.type !== type) throw new BadRequestException('A categoria não é deste tipo de lançamento');
  }
}
