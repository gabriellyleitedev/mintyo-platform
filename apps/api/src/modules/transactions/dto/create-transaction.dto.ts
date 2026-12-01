import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { IsCalendarDate } from '../../../common/validation/is-calendar-date.js';
import { MAX_AMOUNT_CENTS } from '../../../domain/money.js';
import { PaymentMethod, TransactionOrigin, TransactionStatus, TransactionType } from '../../../generated/prisma/enums.js';

export class CreateTransactionDto {
  // O app gera o id (UUID) para já usar o lançamento antes da resposta; o banco garante que é único.
  @ApiPropertyOptional({ format: 'uuid', description: 'Opcional: id gerado pelo app' })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({ enum: TransactionType })
  @IsEnum(TransactionType)
  type!: TransactionType;

  @ApiProperty({ enum: TransactionStatus })
  @IsEnum(TransactionStatus)
  status!: TransactionStatus;

  @ApiProperty({ example: 150050, description: 'Valor em centavos (R$ 1.500,50 = 150050)' })
  @IsInt({ message: 'amountCents precisa ser um número inteiro de centavos' })
  @Min(1, { message: 'O valor precisa ser maior que zero' })
  @Max(MAX_AMOUNT_CENTS, { message: 'Esse valor é alto demais' })
  amountCents!: number;

  @ApiProperty({ example: '2026-11-21' })
  @IsCalendarDate()
  date!: string;

  @ApiProperty({ enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  paymentMethod!: PaymentMethod;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  accountId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  categoryId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true, description: 'Cliente ou fornecedor. null tira o contato' })
  @ValidateIf((_o, value) => value !== null)
  @IsOptional()
  @IsUUID()
  contactId?: string | null;

  @ApiPropertyOptional({ maxLength: 200, description: 'Texto vazio apaga a descrição' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  description?: string;

  @ApiPropertyOptional({ enum: TransactionOrigin, default: TransactionOrigin.MANUAL, description: 'ASSISTANT quando veio de um rascunho da IA. Não muda depois' })
  @IsOptional()
  @IsEnum(TransactionOrigin)
  origin?: TransactionOrigin;
}
