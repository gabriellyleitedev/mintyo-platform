import type { Cents } from './money.js';
import type { PlannedEntry } from './pluggy.js';

const real = (cents: Cents) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const MAX_SINGLE = 5;

/** Um aviso por movimento novo; muitos de uma vez viram um só */
export function movementNotices(entries: readonly PlannedEntry[], personal: boolean): { title: string; body: string }[] {
  const news = entries.filter((e) => !e.transfer && e.status === 'COMPLETED');
  if (news.length > MAX_SINGLE) return [{ title: 'Movimentos novos no banco', body: `${news.length} lançamentos entraram. Toque para ver.` }];
  return news.map((e) => ({
    title: e.type === 'INCOME' ? (personal ? 'Dinheiro recebido' : 'Entrada nova') : e.type === 'INVESTMENT' ? 'Dinheiro investido' : personal ? 'Compra nova' : 'Saída nova',
    body: `${real(e.amountCents)} · ${e.description || e.category}`,
  }));
}

export function billsNotice(bills: readonly { date: string; amountCents: Cents }[], today: string): { title: string; body: string } | null {
  const late = bills.filter((b) => b.date < today);
  const due = bills.filter((b) => b.date === today);
  if (!late.length && !due.length) return null;
  const total = [...late, ...due].reduce((sum, b) => sum + b.amountCents, 0);
  const parts = [due.length && `${due.length} para hoje`, late.length && `${late.length} em atraso`].filter(Boolean);
  return { title: 'Contas para pagar', body: `${parts.join(' e ')}: ${real(total)}` };
}
