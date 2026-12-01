import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOkResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import type { AuthUser } from '../../auth/auth-strategy.js';
import { CurrentUser } from '../../auth/decorators.js';
import { normalizeName } from '../../common/text/normalize-name.js';
import { IsName } from '../../common/validation/name.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export class EnsureContactDto {
  @IsName('Loja Bela Vista')
  name!: string;
}

const select = { id: true, name: true } as const;

// Clientes e fornecedores: só o nome. Quem é cliente ou fornecedor sai dos lançamentos.
@ApiTags('contacts')
@ApiUnauthorizedResponse({ description: 'Sem usuário no pedido' })
@Controller('contacts')
export class ContactsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.prisma.contact.findMany({ where: { userId: user.id }, select, orderBy: { name: 'asc' } });
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Contato com esse nome (criado se ainda não existia)' })
  ensure(@CurrentUser() user: AuthUser, @Body() dto: EnsureContactDto) {
    const normalizedName = normalizeName(dto.name);
    return this.prisma.contact.upsert({
      where: { userId_normalizedName: { userId: user.id, normalizedName } },
      create: { userId: user.id, name: dto.name, normalizedName },
      update: {},
      select,
    });
  }
}
