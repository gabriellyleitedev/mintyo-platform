import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '../../auth/auth-strategy.js';
import { CurrentUser } from '../../auth/decorators.js';
import { RemoveAllQuery, RestoreManyDto } from './dto/bulk.dto.js';
import { CreateTransactionDto } from './dto/create-transaction.dto.js';
import { ListTransactionsQuery } from './dto/list-transactions.query.js';
import { ReplaceTransactionsDto } from './dto/replace-transactions.dto.js';
import { UpdateTransactionDto } from './dto/update-transaction.dto.js';
import { TransactionsService } from './transactions.service.js';

@ApiTags('transactions')
@ApiUnauthorizedResponse({ description: 'Sem usuário no pedido' })
@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactions: TransactionsService) {}

  @Post()
  @ApiCreatedResponse({ description: 'Lançamento criado' })
  @ApiBadRequestResponse({ description: 'Dados inválidos, ou banco/categoria que não são do usuário' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTransactionDto) {
    return this.transactions.create(user.id, dto);
  }

  @Get()
  @ApiOkResponse({ description: 'Página de lançamentos, do mais recente para o mais antigo' })
  list(@CurrentUser() user: AuthUser, @Query() query: ListTransactionsQuery) {
    return this.transactions.list(user.id, query);
  }

  @Put()
  @ApiOkResponse({ description: 'Troca a lista inteira (renomear categoria, apagar todos, restaurar cópia, desfazer)' })
  @ApiConflictResponse({ description: 'A lista tem lançamentos de outro usuário' })
  replaceAll(@CurrentUser() user: AuthUser, @Body() dto: ReplaceTransactionsDto) {
    return this.transactions.replaceAll(user.id, dto.items);
  }

  @Delete()
  @ApiOkResponse({ description: 'Exclui todos os lançamentos e devolve os ids, para desfazer' })
  removeAll(@CurrentUser() user: AuthUser, @Query() { permanent }: RemoveAllQuery) {
    return this.transactions.removeAll(user.id, permanent === 'true');
  }

  @Post('restore')
  @HttpCode(HttpStatus.OK)
  restoreMany(@CurrentUser() user: AuthUser, @Body() { ids }: RestoreManyDto) {
    return this.transactions.restoreMany(user.id, ids);
  }

  @Get(':id')
  @ApiNotFoundResponse({ description: 'Não existe, foi apagado ou é de outro usuário' })
  findOne(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.transactions.findOne(user.id, id);
  }

  @Patch(':id')
  @ApiNotFoundResponse({ description: 'Não existe, foi apagado ou é de outro usuário' })
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTransactionDto) {
    return this.transactions.update(user.id, id, dto);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Lançamento apagado volta a valer (desfazer)' })
  @ApiNotFoundResponse({ description: 'Não está apagado, não existe ou é de outro usuário' })
  restore(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.transactions.restore(user.id, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Lançamento apagado' })
  @ApiNotFoundResponse({ description: 'Não existe, já foi apagado ou é de outro usuário' })
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.transactions.remove(user.id, id);
  }
}
