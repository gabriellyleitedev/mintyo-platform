import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiPropertyOptional, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import type { AuthUser } from '../../auth/auth-strategy.js';
import { CurrentUser } from '../../auth/decorators.js';
import { normalizeName } from '../../common/text/normalize-name.js';
import { IsName } from '../../common/validation/name.js';
import { TransactionType } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CategoriesService } from './categories.service.js';
import { RenameCategoryDto } from './dto/rename-category.dto.js';

export class EnsureCategoryDto {
  @ApiProperty({ enum: TransactionType })
  @IsEnum(TransactionType)
  type!: TransactionType;

  @IsName('Aluguel')
  name!: string;
}

export class ListCategoriesQuery {
  @ApiPropertyOptional({ enum: TransactionType })
  @IsOptional()
  @IsEnum(TransactionType)
  type?: TransactionType;
}

const select = { id: true, type: true, name: true } as const;

@ApiTags('categories')
@ApiUnauthorizedResponse({ description: 'Sem usuário no pedido' })
@Controller('categories')
export class CategoriesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly categories: CategoriesService,
  ) {}

  @Post('rename')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Ids dos lançamentos que mudaram de categoria' })
  rename(@CurrentUser() user: AuthUser, @Body() dto: RenameCategoryDto) {
    return this.categories.rename(user.id, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListCategoriesQuery) {
    return this.prisma.category.findMany({
      where: { userId: user.id, type: query.type },
      select,
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Categoria com esse nome e tipo (criada se ainda não existia)' })
  ensure(@CurrentUser() user: AuthUser, @Body() dto: EnsureCategoryDto) {
    const normalizedName = normalizeName(dto.name);
    return this.prisma.category.upsert({
      where: { userId_type_normalizedName: { userId: user.id, type: dto.type, normalizedName } },
      create: { userId: user.id, type: dto.type, name: dto.name, normalizedName },
      update: {},
      select,
    });
  }
}
