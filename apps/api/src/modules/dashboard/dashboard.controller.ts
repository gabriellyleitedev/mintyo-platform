import { Controller, Get, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiPropertyOptional, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { ArrayMaxSize, IsIn, IsOptional, IsUUID, ValidateBy } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { HORIZONS, type Horizon } from '../../domain/forecast.js';
import { isIsoMonth } from '../../domain/result.js';
import type { AuthUser } from '../../auth/auth-strategy.js';
import { CurrentUser } from '../../auth/decorators.js';
import { IsCalendarDate } from '../../common/validation/is-calendar-date.js';
import { DashboardService } from './dashboard.service.js';

/** Só as contas escolhidas (ids separados por vírgula). Vazio: todas */
export class ScopeQuery {
  @ApiPropertyOptional({ example: 'id1,id2', description: 'Contas a considerar, separadas por vírgula. Padrão: todas' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.split(',').filter(Boolean) : value))
  @IsUUID('all', { each: true, message: 'accounts precisa ser uma lista de ids de contas' })
  @ArrayMaxSize(20)
  accounts?: string[];
}

export class OverviewQuery extends ScopeQuery {
  @ApiPropertyOptional({ example: '2026-11-21', description: 'Dia de referência. Padrão: hoje no fuso do usuário' })
  @IsOptional()
  @IsCalendarDate()
  date?: string;
}

export class ResultQuery extends ScopeQuery {
  @ApiPropertyOptional({ example: '2026-11', description: 'Mês do resultado. Padrão: o mês de hoje no fuso do usuário' })
  @IsOptional()
  @ValidateBy({
    name: 'isIsoMonth',
    validator: { validate: (value: unknown) => typeof value === 'string' && isIsoMonth(value) },
  }, { message: 'month precisa ser um mês válido no formato AAAA-MM' })
  month?: string;
}

export class ForecastQuery extends ScopeQuery {
  @ApiPropertyOptional({ enum: HORIZONS, example: 90, description: 'Quantos dias para a frente. Padrão: 90' })
  @IsOptional()
  @Type(() => Number)
  @IsIn(HORIZONS, { message: 'days precisa ser 30, 60, 90 ou 180' })
  days?: Horizon;
}

@ApiTags('dashboard')
@ApiUnauthorizedResponse({ description: 'Sem usuário no pedido' })
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('overview')
  @ApiOkResponse({ description: 'Saldo, totais do mês, série de 30 dias, pendências e últimos lançamentos' })
  @ApiBadRequestResponse({ description: 'Data inválida' })
  overview(@CurrentUser() user: AuthUser, @Query() query: OverviewQuery) {
    return this.dashboard.overview(user.id, query.date, query.accounts);
  }

  @Get('forecast')
  @ApiOkResponse({ description: 'Fluxo de caixa projetado: saldo dia a dia, confirmado/provável/estimado, avisos e placar de acerto' })
  @ApiBadRequestResponse({ description: 'Horizonte inválido' })
  forecast(@CurrentUser() user: AuthUser, @Query() query: ForecastQuery) {
    return this.dashboard.forecast(user.id, query.days ?? 90, query.accounts);
  }

  @Get('journey')
  @ApiOkResponse({ description: 'Evolução do saldo desde o primeiro lançamento: meses, o que mexeu, marcos, reserva, projeção e contas que se repetem. null sem lançamentos' })
  journey(@CurrentUser() user: AuthUser, @Query() query: ScopeQuery) {
    return this.dashboard.journey(user.id, query.accounts);
  }

  @Get('today')
  @ApiOkResponse({ description: 'Tela Hoje: o veredito do caixa, quanto voltou depois de cobrar e o que fazer agora (o quê, por quê e o melhor a fazer)' })
  today(@CurrentUser() user: AuthUser, @Query() query: ScopeQuery) {
    return this.dashboard.today(user.id, query.accounts);
  }

  @Get('ai-center')
  @ApiOkResponse({ description: 'Central da IA: o que a IA lançou nos últimos 30 dias, sugestões com o porquê e pendências esperando aprovação' })
  aiCenter(@CurrentUser() user: AuthUser, @Query() query: ScopeQuery) {
    return this.dashboard.aiCenter(user.id, query.accounts);
  }

  @Get('result')
  @ApiOkResponse({ description: 'Resultado do mês (DRE): receitas e despesas pagas por categoria, lucro, margem e o mês anterior' })
  @ApiBadRequestResponse({ description: 'Mês inválido' })
  result(@CurrentUser() user: AuthUser, @Query() query: ResultQuery) {
    return this.dashboard.result(user.id, query.month, query.accounts);
  }
}
