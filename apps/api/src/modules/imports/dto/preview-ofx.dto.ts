import { ApiProperty } from '@nestjs/swagger';
import { IsBase64, IsUUID, MaxLength } from 'class-validator';

/** Base64 de um arquivo de até 2 MB */
export const OFX_MAX_BASE64 = 2_796_204;

export class PreviewOfxDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  accountId!: string;

  @ApiProperty({ description: 'Arquivo .ofx em base64' })
  @MaxLength(OFX_MAX_BASE64, { message: 'O arquivo passa de 2 MB. Baixe um período menor' })
  @IsBase64({}, { message: 'Arquivo inválido' })
  file!: string;
}
