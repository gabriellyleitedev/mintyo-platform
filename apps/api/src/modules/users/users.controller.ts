import { Body, Controller, Delete, Get, HttpCode, HttpStatus, NotFoundException, Put } from '@nestjs/common';
import { ApiBadRequestResponse, ApiNoContentResponse, ApiOkResponse, ApiProperty, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';
import { AuthService } from '../../auth/auth.service.js';
import type { AuthUser } from '../../auth/auth-strategy.js';
import { CurrentUser } from '../../auth/decorators.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { BusinessDto } from './dto/business.dto.js';

export class DeleteAccountDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  password!: string;
}

const NEGOCIO = { businessType: true, city: true, businessSize: true, audience: true, usage: true } as const;

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  @Get('me')
  @ApiOkResponse({ schema: { example: { id: 'uuid', email: 'teste@mintyo.dev', firstName: 'Ana', lastName: 'Souza' } } })
  @ApiUnauthorizedResponse({ description: 'Sem usuário no pedido' })
  async me(@CurrentUser() user: AuthUser) {
    const perfil = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { id: true, email: true, firstName: true, lastName: true },
    });
    if (!perfil) throw new NotFoundException('Usuário não encontrado');
    return perfil;
  }

  @Get('me/business')
  @ApiOkResponse({ schema: { example: { businessType: 'Padaria', city: 'São Paulo', businessSize: 'MEI', audience: 'PEOPLE', usage: 'BUSINESS' } } })
  async business(@CurrentUser() user: AuthUser) {
    const dados = await this.prisma.userSettings.findUnique({ where: { userId: user.id }, select: NEGOCIO });
    return dados ?? { businessType: null, city: null, businessSize: null, audience: null, usage: 'BUSINESS' };
  }

  @Put('me/business')
  @ApiOkResponse({ description: 'O que não vier no corpo fica como está; texto vazio apaga' })
  async saveBusiness(@CurrentUser() user: AuthUser, @Body() body: BusinessDto) {
    const texto = (v: string | undefined) => (v === undefined ? undefined : v.trim().replace(/\s+/g, ' ') || null);
    const data = { businessType: texto(body.businessType), city: texto(body.city), businessSize: body.businessSize, audience: body.audience, usage: body.usage };
    return this.prisma.userSettings.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data, select: NEGOCIO });
  }

  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Conta e todos os dados apagados de vez' })
  @ApiBadRequestResponse({ description: 'Senha incorreta' })
  async deleteMe(@CurrentUser() user: AuthUser, @Body() { password }: DeleteAccountDto) {
    await this.auth.deleteAccount(user.id, password);
  }
}
