import { Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiServiceUnavailableResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthUser } from '../../auth/auth-strategy.js';
import { CurrentUser } from '../../auth/decorators.js';
import { BankService } from './bank.service.js';

@ApiTags('bank')
@ApiUnauthorizedResponse({ description: 'Sem usuário no pedido' })
@Controller('bank')
export class BankController {
  constructor(private readonly bank: BankService) {}

  @Get('status')
  @ApiOkResponse({ description: 'Se esta conta tem o banco conectado' })
  status(@CurrentUser() user: AuthUser) {
    return this.bank.status(user.id);
  }

  @Post('preview')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOkResponse({ description: 'O que entraria, por conta. Nada é gravado' })
  @ApiNotFoundResponse({ description: 'Esta conta não tem o banco conectado' })
  @ApiServiceUnavailableResponse({ description: 'A Pluggy não respondeu' })
  preview(@CurrentUser() user: AuthUser) {
    return this.bank.preview(user.id);
  }

  @Post('sync')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOkResponse({ description: 'Quantos lançamentos entraram. Repetir não duplica' })
  sync(@CurrentUser() user: AuthUser) {
    return this.bank.sync(user.id);
  }
}
