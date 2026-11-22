/** Data de calendário "AAAA-MM-DD" */
export type IsoDate = string;

const MIN_YEAR = 1900;
const MAX_YEAR = 2100;
const DAY_MS = 86_400_000;

const toUtc = (date: IsoDate) => {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
};

/** Recusa datas que não existem, como 31/02 ou 29/02 fora de ano bissexto. */
export function isValidDate(year: number, month: number, day: number): boolean {
  if (![year, month, day].every(Number.isInteger)) return false;
  if (year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12 || day < 1) return false;
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isIsoDate(value: string): value is IsoDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  return isValidDate(year, month, day);
}

/** Dias de calendário de `a` até `b` (b − a), sem sofrer com horário de verão. */
export const diffInDays = (a: IsoDate, b: IsoDate): number => Math.round((toUtc(b) - toUtc(a)) / DAY_MS);

export const addDays = (date: IsoDate, days: number): IsoDate =>
  new Date(toUtc(date) + days * DAY_MS).toISOString().slice(0, 10);

export const startOfMonth = (date: IsoDate): IsoDate => `${date.slice(0, 8)}01`;

export const startOfYear = (date: IsoDate): IsoDate => `${date.slice(0, 4)}-01-01`;

/** "Hoje" no fuso do usuário: o servidor roda em UTC, onde 22h no Brasil já é amanhã. */
export function todayIn(timeZone: string, now: Date = new Date()): IsoDate {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
