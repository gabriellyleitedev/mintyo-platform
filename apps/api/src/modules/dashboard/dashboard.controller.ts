import { Controller, Get, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiPropertyOptional, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import type { AuthUser } from '../../auth/auth-strategy.js';
import { CurrentUser } from '../../auth/decorators.js';
import { IsCalendarDate } from '../../common/validation/is-calendar-date.js';
import { DashboardService } from './dashboard.service.js';

export class OverviewQuery {
  @ApiPropertyOptional({ example: '2026-11-21', description: 'Dia de referência. Padrão: hoje no fuso do usuário' })
  @IsOptional()
  @IsCalendarDate()
  date?: string;
}

@ApiTags('dashboard')
@ApiUnauthorizedResponse({ description: 'Sem usuário no pedido' })
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('overview')
  @ApiOkResponse({ description: 'Saldo, totais do mês, série de 30 dias, pendências, últimos lançamentos e limite do MEI' })
  @ApiBadRequestResponse({ description: 'Data inválida' })
  overview(@CurrentUser() user: AuthUser, @Query() query: OverviewQuery) {
    return this.dashboard.overview(user.id, query.date);
  }
}
