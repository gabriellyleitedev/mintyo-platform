import { Controller, Get, NotFoundException } from '@nestjs/common';
import { ApiOkResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import type { AuthUser } from '../../auth/auth-strategy.js';
import { CurrentUser } from '../../auth/decorators.js';
import { PrismaService } from '../../prisma/prisma.service.js';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('me')
  @ApiOkResponse({ schema: { example: { id: 'uuid', email: 'teste@treeyo.dev', firstName: 'Ana', lastName: 'Souza' } } })
  @ApiUnauthorizedResponse({ description: 'Sem usuário no pedido' })
  async me(@CurrentUser() user: AuthUser) {
    const perfil = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { id: true, email: true, firstName: true, lastName: true },
    });
    if (!perfil) throw new NotFoundException('Usuário não encontrado');
    return perfil;
  }
}
