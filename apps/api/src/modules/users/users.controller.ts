import { Body, Controller, Delete, Get, HttpCode, HttpStatus, NotFoundException } from '@nestjs/common';
import { ApiBadRequestResponse, ApiNoContentResponse, ApiOkResponse, ApiProperty, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';
import { AuthService } from '../../auth/auth.service.js';
import type { AuthUser } from '../../auth/auth-strategy.js';
import { CurrentUser } from '../../auth/decorators.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export class DeleteAccountDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  password!: string;
}

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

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

  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Conta e todos os dados apagados de vez' })
  @ApiBadRequestResponse({ description: 'Senha incorreta' })
  async deleteMe(@CurrentUser() user: AuthUser, @Body() { password }: DeleteAccountDto) {
    await this.auth.deleteAccount(user.id, password);
  }
}
