import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsOptional, IsString, Matches } from 'class-validator';
import { OFX_MAX_MOVEMENTS } from '../../../domain/ofx.js';
import { PreviewOfxDto } from './preview-ofx.dto.js';

export class ImportOfxDto extends PreviewOfxDto {
  @ApiProperty({ description: 'O fileHash que a prévia devolveu' })
  @Matches(/^[0-9a-f]{64}$/, { message: 'Faça a prévia do arquivo antes de importar' })
  fileHash!: string;

  @ApiPropertyOptional({ type: [String], description: 'Novos que a pessoa desmarcou' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(OFX_MAX_MOVEMENTS)
  @IsString({ each: true })
  skip?: string[];

  @ApiPropertyOptional({ type: [String], description: '"Parece repetido" que a pessoa marcou' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(OFX_MAX_MOVEMENTS)
  @IsString({ each: true })
  include?: string[];
}
