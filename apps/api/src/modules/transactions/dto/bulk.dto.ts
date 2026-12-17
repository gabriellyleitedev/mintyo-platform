import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsIn, IsOptional, IsUUID } from 'class-validator';

export class RemoveAllQuery {
  @ApiPropertyOptional({ enum: ['true'], description: 'Apaga do banco, sem volta' })
  @IsOptional()
  @IsIn(['true'])
  permanent?: 'true';
}

export class RestoreManyDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(50_000)
  @IsUUID(undefined, { each: true })
  ids!: string[];
}
