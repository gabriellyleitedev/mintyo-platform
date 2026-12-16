import { BadRequestException, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { addDays } from '../../domain/dates.js';
import { decodeOfx, OfxError, parseOfx, type OfxStatement } from '../../domain/ofx.js';
import { accountWarning, externalIds, previewImport, type PreviewItem } from '../../domain/ofxImport.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { toDbDate } from '../transactions/transaction.mapper.js';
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

  async preview(userId: string, { accountId, file }: PreviewOfxDto): Promise<OfxPreview> {
    const account = await this.prisma.account.findFirst({ where: { id: accountId, userId }, select: { name: true } });
    if (!account) throw new BadRequestException('Banco não encontrado');

    const bytes = Buffer.from(file, 'base64');
    const statement = read(bytes);
    return {
      fileHash: createHash('sha256').update(bytes).digest('hex'),
      warning: accountWarning(statement.bankId, account.name),
      ignored: statement.ignored,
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

function read(bytes: Buffer): OfxStatement {
  try {
    return parseOfx(decodeOfx(bytes));
  } catch (error) {
    if (error instanceof OfxError) throw new BadRequestException(error.message);
    throw error;
  }
}
