import { registerDecorator, type ValidationOptions } from 'class-validator';
import { isIsoDate } from '../../domain/dates.js';

// "AAAA-MM-DD" que existe no calendário: recusa 2026-02-30.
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
