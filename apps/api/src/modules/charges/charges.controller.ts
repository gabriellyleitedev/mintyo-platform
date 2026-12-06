import { Body, Controller, HttpCode, HttpStatus, NotFoundException, Post } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiProperty, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import type { AuthUser } from '../../auth/auth-strategy.js';
import { CurrentUser } from '../../auth/decorators.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export class ChargeDto {
  @ApiProperty({ format: 'uuid', description: 'Entrada pendente que foi cobrada' })
  @IsUUID()
  transactionId!: string;
}

// Registra a cobrança: é o que permite medir o dinheiro que voltou depois de cobrar
@ApiTags('charges')
@ApiUnauthorizedResponse({ description: 'Sem usuário no pedido' })
@Controller('charges')
export class ChargesController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Cobrança registrada' })
  @ApiNotFoundResponse({ description: 'Entrada a receber não encontrada (ou de outra pessoa)' })
  async create(@CurrentUser() user: AuthUser, @Body() dto: ChargeDto) {
    const conta = await this.prisma.transaction.findFirst({
      where: { id: dto.transactionId, userId: user.id, deletedAt: null, type: 'INCOME', status: 'PENDING' },
      select: { id: true },
    });
    if (!conta) throw new NotFoundException('Entrada a receber não encontrada');
    const { id, createdAt } = await this.prisma.charge.create({ data: { userId: user.id, transactionId: conta.id }, select: { id: true, createdAt: true } });
    return { id, createdAt };
  }
}
