import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsEnum, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { IsName } from '../../../common/validation/name.js';
import { AccountKind } from '../../../generated/prisma/enums.js';
import { CreateTransactionDto } from './create-transaction.dto.js';

export const MAX_REPLACE_ITEMS = 10_000;

// Banco e categoria vão pelo nome: a lista pode vir de uma cópia de segurança, sem os ids do banco.
export class ReplaceTransactionItemDto extends OmitType(CreateTransactionDto, ['id', 'accountId', 'categoryId', 'contactId'] as const) {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id!: string;

  @IsName('Nubank PJ')
  accountName!: string;

  @ApiPropertyOptional({ enum: AccountKind, default: AccountKind.BANK })
  @IsOptional()
  @IsEnum(AccountKind)
  accountKind?: AccountKind;

  @IsName('Aluguel')
  categoryName!: string;

  @IsOptional()
  @IsName('Loja Bela Vista')
  contactName?: string;
}

export class ReplaceTransactionsDto {
  @ApiProperty({ type: [ReplaceTransactionItemDto], maxItems: MAX_REPLACE_ITEMS })
  @IsArray()
  @ArrayMaxSize(MAX_REPLACE_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => ReplaceTransactionItemDto)
  items!: ReplaceTransactionItemDto[];
}
