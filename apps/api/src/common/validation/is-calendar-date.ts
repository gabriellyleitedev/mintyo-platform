import { registerDecorator, type ValidationOptions } from 'class-validator';
import { isIsoDate } from '../../domain/dates.js';

export function IsCalendarDate(options?: ValidationOptions) {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name: 'isCalendarDate',
      target: target.constructor,
      propertyName,
      options: { message: `${propertyName} precisa ser uma data válida no formato AAAA-MM-DD`, ...options },
      validator: { validate: (value: unknown) => typeof value === 'string' && isIsoDate(value) },
    });
}
