import { describe, expect, it } from 'vitest';
import { addDays, diffInDays, isIsoDate, startOfMonth, startOfYear, todayIn } from './dates.js';

describe('isIsoDate', () => {
  it.each(['2026-11-17', '2028-02-29', '2026-12-31'])('aceita %s', (data) => {
    expect(isIsoDate(data)).toBe(true);
  });

  it.each(['2026-02-30', '2026-02-29', '2026-13-01', '2026-00-10', '0026-01-01', '17/11/2026', '2026-1-5', ''])(
    'recusa "%s"',
    (data) => {
      expect(isIsoDate(data)).toBe(false);
    },
  );
});

describe('diffInDays', () => {
  it('conta dias de calendário', () => {
    expect(diffInDays('2026-11-17', '2026-11-20')).toBe(3);
    expect(diffInDays('2026-11-20', '2026-11-17')).toBe(-3);
    expect(diffInDays('2026-12-31', '2027-01-01')).toBe(1);
  });
});

describe('addDays, startOfMonth e startOfYear', () => {
  it('atravessam mês e ano', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(startOfMonth('2026-11-17')).toBe('2026-11-01');
    expect(startOfYear('2026-11-17')).toBe('2026-01-01');
  });
});

describe('todayIn', () => {
  it('usa o fuso do usuário, não o do servidor (bug das 21h)', () => {
    // 22/11 às 01:30 em UTC ainda é 21/11 às 22:30 em São Paulo
    const madrugadaUtc = new Date('2026-11-22T01:30:00Z');
    expect(todayIn('America/Sao_Paulo', madrugadaUtc)).toBe('2026-11-21');
    expect(todayIn('UTC', madrugadaUtc)).toBe('2026-11-22');
  });
});
