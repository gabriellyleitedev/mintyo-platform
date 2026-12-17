import { Injectable, NotFoundException } from '@nestjs/common';
import { normalizeName } from '../../common/text/normalize-name.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { RenameCategoryDto } from './dto/rename-category.dto.js';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Renomeia ou junta duas categorias, mexendo só na categoria dos lançamentos */
  rename(userId: string, { type, from, to, ids }: RenameCategoryDto): Promise<{ ids: string[] }> {
    return this.prisma.$transaction(async (tx) => {
      const where = (normalizedName: string) => ({ userId_type_normalizedName: { userId, type, normalizedName } });
      const source = await tx.category.findUnique({ where: where(normalizeName(from)) });
      if (!source) throw new NotFoundException('Categoria não encontrada');

      const target = await tx.category.upsert({
        where: where(normalizeName(to)),
        create: { userId, type, name: to, normalizedName: normalizeName(to) },
        update: { name: to },
      });
      const moved = await tx.transaction.findMany({
        where: { userId, categoryId: source.id, ...(ids && { id: { in: ids } }) },
        select: { id: true },
      });
      const movedIds = moved.map((t) => t.id);

      if (target.id !== source.id) {
        await tx.transaction.updateMany({ where: { userId, id: { in: movedIds } }, data: { categoryId: target.id } });
        await tx.category.deleteMany({ where: { id: source.id, userId, transactions: { none: {} } } });
      }
      return { ids: movedIds };
    });
  }
}
