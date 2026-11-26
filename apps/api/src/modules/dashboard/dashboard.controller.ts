import { Controller, Get, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiPropertyOptional, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { IsOptional, ValidateBy } from 'class-validator';
import { isIsoMonth } from '../../domain/result.js';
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

export class ResultQuery {
  @ApiPropertyOptional({ example: '2026-11', description: 'Mês do resultado. Padrão: o mês de hoje no fuso do usuário' })
  @IsOptional()
  @ValidateBy({
    name: 'isIsoMonth',
    validator: { validate: (value: unknown) => typeof value === 'string' && isIsoMonth(value) },
  }, { message: 'month precisa ser um mês válido no formato AAAA-MM' })
  month?: string;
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

  @Get('result')
  @ApiOkResponse({ description: 'Resultado do mês (DRE): receitas e despesas pagas por categoria, lucro, margem e o mês anterior' })
  @ApiBadRequestResponse({ description: 'Mês inválido' })
  result(@CurrentUser() user: AuthUser, @Query() query: ResultQuery) {
    return this.dashboard.result(user.id, query.month);
  }
}
