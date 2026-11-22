import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';
import { cleanName } from '../text/normalize-name.js';

// Nome de banco ou categoria: sem espaços sobrando, de 1 a 60 letras.
export const IsName = (example: string) =>
  applyDecorators(
    ApiProperty({ example, minLength: 1, maxLength: 60 }),
    Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? cleanName(value) : value)),
    IsString(),
    Length(1, 60, { message: 'O nome precisa ter de 1 a 60 letras' }),
  );
