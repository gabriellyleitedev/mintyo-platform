import { createHash } from 'node:crypto';
import { diffInDays, type IsoDate } from './dates.js';
import type { Cents } from './money.js';
import type { OfxMovement } from './ofx.js';

const SAME_MOVEMENT_DAYS = 3;
const PENDING_BILL_DAYS = 5;

const BANKS: Record<string, string> = {
  '001': 'Brasil', '033': 'Santander', '077': 'Inter', '104': 'Caixa', '208': 'BTG', '237': 'Bradesco',
  '260': 'Nubank', '336': 'C6', '341': 'Itaú', '748': 'Sicredi', '756': 'Sicoob',
};

export interface ExistingEntry {
  id: string;
  accountId: string;
  type: 'INCOME' | 'EXPENSE' | 'INVESTMENT';
  status: 'PENDING' | 'COMPLETED';
  amountCents: Cents;
  date: IsoDate;
  externalId: string | null;
  deleted: boolean;
}

export interface PreviewItem {
  externalId: string;
  date: IsoDate;
  type: 'INCOME' | 'EXPENSE';
  amountCents: Cents;
  description: string;
  status: 'new' | 'imported' | 'possible_duplicate';
  matchId: string | null;
}

const hash = (parts: (string | number)[]) => createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 32);

/** O FITID sozinho não basta: há banco que repete ou reaproveita o número */
export function externalIds(movements: readonly OfxMovement[]): string[] {
  const seen = new Map<string, number>();
  return movements.map((m) => {
    const base = hash([m.fitId ?? m.description, m.date, m.amountCents]);
    const repeat = seen.get(base) ?? 0;
    seen.set(base, repeat + 1);
    return repeat ? `ofx:${base}:${repeat}` : `ofx:${base}`;
  });
}

export function previewImport(movements: readonly OfxMovement[], existing: readonly ExistingEntry[], accountId: string): PreviewItem[] {
  const ids = externalIds(movements);
  const imported = new Map(existing.filter((e) => e.accountId === accountId && e.externalId).map((e) => [e.externalId!, e]));
  const used = new Set(ids.flatMap((id) => imported.get(id)?.id ?? []));

  return movements.map((m, i) => {
    const type = m.amountCents > 0 ? 'INCOME' : 'EXPENSE';
    const amountCents = Math.abs(m.amountCents);
    const item = { externalId: ids[i], date: m.date, type, amountCents, description: m.description } as const;
    const same = imported.get(ids[i]);
    if (same) return { ...item, status: 'imported', matchId: same.id };

    const distance = (e: ExistingEntry) => Math.abs(diffInDays(e.date, m.date));
    const match = existing
      .filter((e) => !e.deleted && !used.has(e.id) && e.type === type && e.amountCents === amountCents)
      .filter((e) => (e.status === 'PENDING' ? distance(e) <= PENDING_BILL_DAYS : e.accountId === accountId && distance(e) <= SAME_MOVEMENT_DAYS))
      .sort((a, b) => distance(a) - distance(b))[0];
    if (!match) return { ...item, status: 'new', matchId: null };
    used.add(match.id);
    return { ...item, status: 'possible_duplicate', matchId: match.id };
  });
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function accountWarning(
  { bankId, accountId }: { bankId: string | null; accountId: string | null },
  { name: accountName, ofxAccountId }: { name: string; ofxAccountId: string | null },
): string | null {
  if (accountId && ofxAccountId && accountId !== ofxAccountId) {
    return `Esse extrato é de outra conta, diferente do que você já importou em “${accountName}”. Confira antes de importar.`;
  }
  const bank = BANKS[(bankId ?? '').replace(/^0+/, '').padStart(3, '0')];
  if (!bank || plain(accountName).includes(plain(bank))) return null;
  return `Esse extrato é do banco ${bank}, mas a conta escolhida é “${accountName}”. Confira antes de importar.`;
}
