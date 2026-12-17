import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { normalizeName } from '../../common/text/normalize-name.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { TransactionStatus, TransactionType } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { CreateTransactionDto } from './dto/create-transaction.dto.js';
import type { ListTransactionsQuery } from './dto/list-transactions.query.js';
import type { ReplaceTransactionItemDto } from './dto/replace-transactions.dto.js';
import type { UpdateTransactionDto } from './dto/update-transaction.dto.js';
import {
  toDbDate,
  toTransactionResponse as toResponse,
  transactionInclude as include,
  type TransactionResponse,
  type TransactionWithRefs,
} from './transaction.mapper.js';

export interface TransactionPage {
  items: TransactionResponse[];
  total: number;
  page: number;
  pageSize: number;
}

@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateTransactionDto): Promise<TransactionResponse> {
    await this.checkReferences(userId, dto.type, dto.accountId, dto.categoryId, dto.contactId);
    const created = await this.prisma.transaction
      .create({
        data: { ...dto, userId, amountCents: BigInt(dto.amountCents), date: toDbDate(dto.date), description: dto.description || null, completedAt: completedAt(dto.status) },
        include,
      })
      .catch((error: unknown) => {
        if ((error as { code?: string }).code === 'P2002') throw new ConflictException('Já existe um lançamento com esse id');
        throw error;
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
    if (dto.type || dto.accountId || dto.categoryId || dto.contactId) {
      await this.checkReferences(userId, dto.type ?? current.type, dto.accountId ?? current.accountId, dto.categoryId ?? current.categoryId, dto.contactId);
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
          completedAt: dto.status && dto.status !== current.status ? completedAt(dto.status) : undefined,
        },
        include,
      })
      .catch((error: unknown) => {
        if ((error as { code?: string }).code === 'P2025') throw new NotFoundException('Lançamento não encontrado');
        throw error;
      });
    return toResponse(updated);
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.transaction.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (count === 0) throw new NotFoundException('Lançamento não encontrado');
  }

  async restore(userId: string, id: string): Promise<TransactionResponse> {
    const { count } = await this.prisma.transaction.updateMany({
      where: { id, userId, deletedAt: { not: null } },
      data: { deletedAt: null },
    });
    if (count === 0) throw new NotFoundException('Lançamento apagado não encontrado');
    return this.findOne(userId, id);
  }

  async removeAll(userId: string, permanent: boolean): Promise<{ ids: string[] }> {
    return this.prisma.$transaction(async (tx) => {
      if (permanent) {
        await tx.transaction.deleteMany({ where: { userId } });
        await deleteUnused(tx, userId);
        return { ids: [] };
      }
      const active = await tx.transaction.findMany({ where: { userId, deletedAt: null }, select: { id: true } });
      const ids = active.map((t) => t.id);
      await tx.transaction.updateMany({ where: { userId, id: { in: ids } }, data: { deletedAt: new Date() } });
      return { ids };
    });
  }

  async restoreMany(userId: string, ids: string[]): Promise<{ total: number }> {
    const { count } = await this.prisma.transaction.updateMany({ where: { userId, id: { in: ids }, deletedAt: { not: null } }, data: { deletedAt: null } });
    return { total: count };
  }

  async replaceAll(userId: string, items: ReplaceTransactionItemDto[]): Promise<{ total: number }> {
    const ids = items.map((item) => item.id);
    if (new Set(ids).size !== ids.length) throw new BadRequestException('A lista tem lançamentos repetidos');

    return this.prisma.$transaction(
      async (tx) => {
        const existing = await tx.transaction.findMany({ where: { id: { in: ids } } });
        if (existing.some((t) => t.userId !== userId)) throw new ConflictException('A lista tem lançamentos que não são seus');

        const accounts = await ensureAccounts(tx, userId, items);
        const categories = await ensureCategories(tx, userId, items);
        const contacts = await ensureContacts(tx, userId, items);
        if (!ids.length) await tx.transaction.deleteMany({ where: { userId } });
        else await tx.transaction.updateMany({ where: { userId, deletedAt: null, id: { notIn: ids } }, data: { deletedAt: new Date() } });

        const byId = new Map(existing.map((t) => [t.id, t]));
        const toCreate: Prisma.TransactionCreateManyInput[] = [];
        for (const item of items) {
          const data = {
            type: item.type,
            status: item.status,
            amountCents: BigInt(item.amountCents),
            date: toDbDate(item.date),
            paymentMethod: item.paymentMethod,
            accountId: accounts.get(normalizeName(item.accountName))!,
            categoryId: categories.get(`${item.type}|${normalizeName(item.categoryName)}`)!,
            contactId: item.contactName ? contacts.get(normalizeName(item.contactName))! : null,
            description: item.description || null,
          };
          const current = byId.get(item.id);
          if (!current) toCreate.push({ id: item.id, userId, origin: item.origin, ...data, completedAt: completedAt(item.status) });
          else if (current.deletedAt || changed(current, data)) await tx.transaction.update({
            where: { id: item.id },
            data: { ...data, deletedAt: null, ...(current.status !== item.status && { completedAt: completedAt(item.status) }) },
          });
        }
        if (toCreate.length) await tx.transaction.createMany({ data: toCreate });

        await deleteUnused(tx, userId);
        return { total: items.length };
      },
      { timeout: 60_000 },
    );
  }

  private async findOwned(userId: string, id: string): Promise<TransactionWithRefs> {
    const transaction = await this.prisma.transaction.findFirst({ where: { id, userId, deletedAt: null }, include });
    if (!transaction) throw new NotFoundException('Lançamento não encontrado');
    return transaction;
  }

  private async checkReferences(userId: string, type: TransactionType, accountId: string, categoryId: string, contactId?: string | null) {
    const [account, category, contact] = await Promise.all([
      this.prisma.account.findFirst({ where: { id: accountId, userId }, select: { id: true } }),
      this.prisma.category.findFirst({ where: { id: categoryId, userId }, select: { type: true } }),
      contactId ? this.prisma.contact.findFirst({ where: { id: contactId, userId }, select: { id: true } }) : true,
    ]);
    if (!account) throw new BadRequestException('Banco não encontrado');
    if (!contact) throw new BadRequestException('Contato não encontrado');
    if (!category) throw new BadRequestException('Categoria não encontrada');
    if (category.type !== type) throw new BadRequestException('A categoria não é deste tipo de lançamento');
  }
}

type Tx = Prisma.TransactionClient;

const completedAt = (status: TransactionStatus) => (status === 'COMPLETED' ? new Date() : null);
type TransactionData = Omit<Prisma.TransactionUncheckedCreateInput, 'userId'>;

function changed(current: Prisma.TransactionGetPayload<object>, data: TransactionData): boolean {
  return (
    current.type !== data.type ||
    current.status !== data.status ||
    current.amountCents !== data.amountCents ||
    current.date.getTime() !== (data.date as Date).getTime() ||
    current.paymentMethod !== data.paymentMethod ||
    current.accountId !== data.accountId ||
    current.categoryId !== data.categoryId ||
    current.contactId !== data.contactId ||
    current.description !== data.description
  );
}

async function deleteUnused(tx: Tx, userId: string) {
  await tx.category.deleteMany({ where: { userId, transactions: { none: {} } } });
  await tx.account.deleteMany({ where: { userId, transactions: { none: {} }, defaultFor: { none: {} } } });
  await tx.contact.deleteMany({ where: { userId, transactions: { none: {} } } });
}

async function ensureAccounts(tx: Tx, userId: string, items: ReplaceTransactionItemDto[]) {
  const unique = new Map(items.map((i) => [normalizeName(i.accountName), i]));
  const ids = new Map<string, string>();
  for (const [normalizedName, item] of unique) {
    const account = await tx.account.upsert({
      where: { userId_normalizedName: { userId, normalizedName } },
      create: { userId, name: item.accountName, normalizedName, kind: item.accountKind },
      update: {},
      select: { id: true },
    });
    ids.set(normalizedName, account.id);
  }
  return ids;
}

async function ensureContacts(tx: Tx, userId: string, items: ReplaceTransactionItemDto[]) {
  const unique = new Map<string, string>();
  for (const { contactName } of items) if (contactName && !unique.has(normalizeName(contactName))) unique.set(normalizeName(contactName), contactName);
  const ids = new Map<string, string>();
  for (const [normalizedName, name] of unique) {
    const contact = await tx.contact.upsert({
      where: { userId_normalizedName: { userId, normalizedName } },
      create: { userId, name, normalizedName },
      update: {},
      select: { id: true },
    });
    ids.set(normalizedName, contact.id);
  }
  return ids;
}

async function ensureCategories(tx: Tx, userId: string, items: ReplaceTransactionItemDto[]) {
  const unique = new Map(items.map((i) => [`${i.type}|${normalizeName(i.categoryName)}`, i]));
  const ids = new Map<string, string>();
  for (const [key, item] of unique) {
    const normalizedName = normalizeName(item.categoryName);
    const category = await tx.category.upsert({
      where: { userId_type_normalizedName: { userId, type: item.type, normalizedName } },
      create: { userId, type: item.type, name: item.categoryName, normalizedName },
      update: { name: item.categoryName },
      select: { id: true },
    });
    ids.set(key, category.id);
  }
  return ids;
}
