import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBadRequestResponse, ApiConflictResponse, ApiCreatedResponse, ApiOkResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthUser } from '../../auth/auth-strategy.js';
import { CurrentUser } from '../../auth/decorators.js';
import { ImportOfxDto } from './dto/import-ofx.dto.js';
import { PreviewOfxDto } from './dto/preview-ofx.dto.js';
import { ImportsService } from './imports.service.js';

@ApiTags('imports')
@ApiUnauthorizedResponse({ description: 'Sem usuário no pedido' })
@Controller('imports/ofx')
export class ImportsController {
  constructor(private readonly imports: ImportsService) {}

  @Post('preview')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOkResponse({ description: 'O que é novo, já importado ou parece repetido. Nada é gravado' })
  @ApiBadRequestResponse({ description: 'Arquivo inválido ou banco que não é do usuário' })
  preview(@CurrentUser() user: AuthUser, @Body() dto: PreviewOfxDto) {
    return this.imports.preview(user.id, dto);
  }

  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiCreatedResponse({ description: 'Quantos lançamentos entraram' })
  @ApiConflictResponse({ description: 'O arquivo não é o mesmo da prévia' })
  import(@CurrentUser() user: AuthUser, @Body() dto: ImportOfxDto) {
    return this.imports.import(user.id, dto);
  }
}
