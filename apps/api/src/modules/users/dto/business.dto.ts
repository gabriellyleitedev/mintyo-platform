import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { Audience, BusinessSize, Usage } from '../../../generated/prisma/enums.js';

const SO_TEXTO = /^[\p{L}\p{N} .,&'\-/()]*$/u;

export class BusinessDto {
  @ApiPropertyOptional({ enum: Usage, description: 'Dinheiro de empresa ou pessoal (CPF)' })
  @IsOptional()
  @IsEnum(Usage)
  usage?: Usage;

  @ApiPropertyOptional({ example: 'Padaria', description: 'Vazio apaga' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  @Matches(SO_TEXTO, { message: 'Use só letras, números e pontuação simples' })
  businessType?: string;

  @ApiPropertyOptional({ example: 'São Paulo', description: 'Vazio apaga' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  @Matches(SO_TEXTO, { message: 'Use só letras, números e pontuação simples' })
  city?: string;

  @ApiPropertyOptional({ enum: BusinessSize, nullable: true })
  @IsOptional()
  @IsEnum(BusinessSize)
  businessSize?: BusinessSize | null;

  @ApiPropertyOptional({ enum: Audience, nullable: true })
  @IsOptional()
  @IsEnum(Audience)
  audience?: Audience | null;
}
