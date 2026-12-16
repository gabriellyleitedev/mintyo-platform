import { isIsoDate, type IsoDate } from './dates.js';
import { MAX_AMOUNT_CENTS, type Cents } from './money.js';

export const OFX_MAX_MOVEMENTS = 2000;

export interface OfxMovement {
  fitId: string | null;
  date: IsoDate;
  /** Negativo é saída */
  amountCents: Cents;
  description: string;
}

export interface OfxStatement {
  bankId: string | null;
  accountId: string | null;
  movements: OfxMovement[];
  /** Linhas do arquivo que ficaram de fora por valor ou data inválidos */
  ignored: number;
}

export class OfxError extends Error {}

export function decodeOfx(bytes: Uint8Array): string {
  const head = Buffer.from(bytes.subarray(0, 400)).toString('latin1');
  if (/CHARSET:\s*1252|encoding=["'](?:windows-1252|iso-8859-1)/i.test(head)) return new TextDecoder('windows-1252').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function field(block: string, tag: string): string {
  const value = new RegExp(`<${tag}>[ \\t]*([^<\\r\\n]*)`, 'i').exec(block)?.[1] ?? '';
  return value
    .replace(/&(amp|lt|gt|quot|apos);/gi, (_, name: string) => ENTITIES[name.toLowerCase()])
    .replace(/[\p{Cc}\s]+/gu, ' ')
    .trim();
}

function toCents(text: string): Cents | null {
  const parts = /^([+-]?)(\d+)(?:[.,](\d{1,2})0*)?$/.exec(text);
  if (!parts) return null;
  const [, sign, units, decimals = ''] = parts;
  const cents = Number(units) * 100 + Number(decimals.padEnd(2, '0'));
  if (cents === 0 || cents > MAX_AMOUNT_CENTS) return null;
  return sign === '-' ? -cents : cents;
}

function toDate(text: string): IsoDate | null {
  const parts = /^(\d{4})(\d{2})(\d{2})/.exec(text);
  const date = parts && `${parts[1]}-${parts[2]}-${parts[3]}`;
  return date && isIsoDate(date) ? date : null;
}

export function parseOfx(text: string): OfxStatement {
  if (!/<OFX>/i.test(text)) throw new OfxError('Esse arquivo não é um extrato OFX');
  if (!/<\/OFX>/i.test(text)) throw new OfxError('O arquivo está incompleto. Baixe o extrato de novo');

  const accounts = new Set([...text.matchAll(/<ACCTID>[ \t]*([^<\r\n]+)/gi)].map((m) => m[1].trim()));
  if (accounts.size > 1) throw new OfxError('O arquivo tem mais de uma conta. Baixe o extrato de uma conta por vez');

  // Dividir pela abertura mantém o tempo proporcional ao tamanho, mesmo num arquivo malformado
  const blocks = text.split(/<STMTTRN>/i).slice(1);
  if (blocks.length > OFX_MAX_MOVEMENTS) throw new OfxError(`O extrato tem mais de ${OFX_MAX_MOVEMENTS} movimentos. Baixe um período menor`);

  const movements: OfxMovement[] = [];
  let ignored = 0;
  for (const rest of blocks) {
    const end = rest.search(/<\/STMTTRN>/i);
    const block = rest.slice(0, end);
    const date = toDate(field(block, 'DTPOSTED'));
    const amountCents = toCents(field(block, 'TRNAMT'));
    if (end < 0 || !date || amountCents === null) {
      ignored++;
      continue;
    }
    movements.push({
      fitId: field(block, 'FITID') || null,
      date,
      amountCents,
      description: (field(block, 'MEMO') || field(block, 'NAME')).slice(0, 200),
    });
  }

  return {
    bankId: field(text, 'BANKID') || null,
    accountId: [...accounts][0] ?? null,
    movements,
    ignored,
  };
}
