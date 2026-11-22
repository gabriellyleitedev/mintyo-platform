import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOkResponse, ApiPropertyOptional, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import type { AuthUser } from '../../auth/auth-strategy.js';
import { CurrentUser } from '../../auth/decorators.js';
import { normalizeName } from '../../common/text/normalize-name.js';
import { IsName } from '../../common/validation/name.js';
import { AccountKind } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export class EnsureAccountDto {
  @IsName('Nubank PJ')
  name!: string;

  @ApiPropertyOptional({ enum: AccountKind, default: AccountKind.BANK })
  @IsOptional()
  @IsEnum(AccountKind)
  kind?: AccountKind;
}

const select = { id: true, name: true, kind: true } as const;

@ApiTags('accounts')
@ApiUnauthorizedResponse({ description: 'Sem usuário no pedido' })
@Controller('accounts')
export class AccountsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.prisma.account.findMany({ where: { userId: user.id }, select, orderBy: { name: 'asc' } });
  }

  // "Nubank pj" e "Nubank PJ" são o mesmo banco: devolve o que já existe em vez de duplicar.
  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Banco com esse nome (criado se ainda não existia)' })
  ensure(@CurrentUser() user: AuthUser, @Body() dto: EnsureAccountDto) {
    const normalizedName = normalizeName(dto.name);
    return this.prisma.account.upsert({
      where: { userId_normalizedName: { userId: user.id, normalizedName } },
      create: { userId: user.id, name: dto.name, normalizedName, kind: dto.kind },
      update: {},
      select,
    });
  }
}
