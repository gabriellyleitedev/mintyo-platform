import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { addDays } from '../../domain/dates.js';
import { decodeOfx, OfxError, parseOfx, type OfxStatement } from '../../domain/ofx.js';
import { accountWarning, externalIds, previewImport, type PreviewItem } from '../../domain/ofxImport.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { toDbDate } from '../transactions/transaction.mapper.js';
import type { ImportOfxDto } from './dto/import-ofx.dto.js';
import type { PreviewOfxDto } from './dto/preview-ofx.dto.js';

export interface OfxPreview {
  fileHash: string;
  warning: string | null;
  ignored: number;
  items: PreviewItem[];
}

@Injectable()
export class ImportsService {
  constructor(private readonly prisma: PrismaService) {}

  async preview(userId: string, dto: PreviewOfxDto): Promise<OfxPreview> {
    const { fileHash, account, statement, items } = await this.analyze(userId, dto);
    return { fileHash, warning: accountWarning(statement, account), ignored: statement.ignored, items };
  }

  /** Só acrescenta, numa transação. O arquivo é relido aqui: valor e data nunca vêm da tela */
  async import(userId: string, dto: ImportOfxDto): Promise<{ imported: number }> {
    const { fileHash, statement, items } = await this.analyze(userId, dto);
    if (fileHash !== dto.fileHash) throw new ConflictException('O arquivo mudou depois da prévia. Confira de novo antes de importar');

    const skip = new Set(dto.skip);
    const include = new Set(dto.include);
    const chosen = items.filter((i) => (i.status === 'new' && !skip.has(i.externalId)) || (i.status === 'possible_duplicate' && include.has(i.externalId)));
    if (!chosen.length) return { imported: 0 };

    return this.prisma.$transaction(async (tx) => {
      const categories = new Map<PreviewItem['type'], string>();
      for (const type of new Set(chosen.map((i) => i.type))) {
        const category = await tx.category.upsert({
          where: { userId_type_normalizedName: { userId, type, normalizedName: 'outros' } },
          create: { userId, type, name: 'Outros', normalizedName: 'outros' },
          update: {},
          select: { id: true },
        });
        categories.set(type, category.id);
      }
      // skipDuplicates: duas confirmações ao mesmo tempo param no índice único do banco
      const { count } = await tx.transaction.createMany({
        skipDuplicates: true,
        data: chosen.map((i) => ({
          userId,
          accountId: dto.accountId,
          categoryId: categories.get(i.type)!,
          externalId: i.externalId,
          type: i.type,
          status: 'COMPLETED' as const,
          completedAt: new Date(),
          amountCents: BigInt(i.amountCents),
          date: toDbDate(i.date),
          paymentMethod: paymentMethodOf(i.description),
          description: i.description || null,
        })),
      });
      if (statement.accountId) await tx.account.update({ where: { id: dto.accountId }, data: { ofxAccountId: statement.accountId } });
      return { imported: count };
    });
  }

  private async analyze(userId: string, { accountId, file }: PreviewOfxDto) {
    const account = await this.prisma.account.findFirst({ where: { id: accountId, userId }, select: { name: true, ofxAccountId: true } });
    if (!account) throw new BadRequestException('Banco não encontrado');

    const bytes = Buffer.from(file, 'base64');
    const statement = read(bytes);
    return {
      fileHash: createHash('sha256').update(bytes).digest('hex'),
      account,
      statement,
      items: previewImport(statement.movements, await this.existing(userId, statement), accountId),
    };
  }

  /** Inclui os excluídos: o que foi importado e apagado não volta */
  private async existing(userId: string, { movements }: OfxStatement) {
    if (!movements.length) return [];
    const dates = movements.map((m) => m.date).sort();
    const rows = await this.prisma.transaction.findMany({
      // Pelo identificador também, para achar um importado que a pessoa mudou de data
      where: {
        userId,
        OR: [
          { date: { gte: toDbDate(addDays(dates[0], -5)), lte: toDbDate(addDays(dates.at(-1)!, 5)) } },
          { externalId: { in: externalIds(movements) } },
        ],
      },
      select: { id: true, accountId: true, type: true, status: true, amountCents: true, date: true, externalId: true, deletedAt: true },
    });
    return rows.map(({ deletedAt, amountCents, date, ...row }) => ({
      ...row,
      amountCents: Number(amountCents),
      date: date.toISOString().slice(0, 10),
      deleted: deletedAt !== null,
    }));
  }
}

const paymentMethodOf = (description: string) => (/pix/i.test(description) ? 'PIX' : /cr[eé]dito/i.test(description) ? 'CREDIT' : 'DEBIT');

function read(bytes: Buffer): OfxStatement {
  try {
    return parseOfx(decodeOfx(bytes));
  } catch (error) {
    if (error instanceof OfxError) throw new BadRequestException(error.message);
    throw error;
  }
}
