import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { IsName } from '../../../common/validation/name.js';
import { TransactionType } from '../../../generated/prisma/enums.js';

export class RenameCategoryDto {
  @ApiProperty({ enum: TransactionType })
  @IsEnum(TransactionType)
  type!: TransactionType;

  @IsName('Aluguel')
  from!: string;

  @IsName('Moradia')
  to!: string;

  @ApiPropertyOptional({ type: [String], description: 'Só estes lançamentos (usado no desfazer)' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50_000)
  @IsUUID(undefined, { each: true })
  ids?: string[];
}
