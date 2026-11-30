import { diffInDays, isIsoDate, type IsoDate } from './dates.js';
import type { Cents } from './money.js';

/** Até quando dá para adiar uma conta de uma vez */
export const MAX_RESCHEDULE_DAYS = 365;

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** 123456 -> "R$ 1.234,56" (espaço comum, que o WhatsApp não quebra estranho) */
export const formatBrl = (cents: Cents) => brl.format(cents / 100).replace(/\s/g, ' ');

/** "2026-12-10" -> "10 de dezembro" */
export function spokenDate(date: IsoDate): string {
  const [, m, d] = date.split('-').map(Number);
  return `${d} de ${MONTHS[m - 1]}`;
}

/** Motivo para não adiar a conta para essa data, ou null se pode */
export function rescheduleProblem(current: IsoDate, next: string, today: IsoDate): string | null {
  if (!isIsoDate(next)) return 'Data inválida, use AAAA-MM-DD';
  if (next === current) return 'A conta já vence nesse dia';
  if (next < today) return 'A nova data precisa ser hoje ou depois';
  if (diffInDays(today, next) > MAX_RESCHEDULE_DAYS) return 'Adie no máximo um ano para a frente';
  return null;
}

export interface ChargeInput {
  amount: Cents;
  dueDate: IsoDate;
  today: IsoDate;
  /** Do que é a cobrança: a descrição do lançamento ou a categoria */
  reference: string;
  businessName?: string | null;
}

/** Mensagem de cobrança educada para o WhatsApp; o tom muda se já venceu */
export function chargeMessage({ amount, dueDate, today, reference, businessName }: ChargeInput): string {
  const from = businessName?.trim() ? ` Aqui é da ${businessName.trim()}.` : '';
  const what = `${formatBrl(amount)} referente a ${reference.trim()}`;
  const late = diffInDays(dueDate, today);
  const body =
    late > 0
      ? `Notamos que o pagamento de ${what}, que venceu em ${spokenDate(dueDate)}, ainda está em aberto. Consegue ver para nós?`
      : late === 0
        ? `Passando para lembrar que o pagamento de ${what} vence hoje.`
        : `Passando para lembrar do pagamento de ${what}, com vencimento em ${spokenDate(dueDate)}.`;
  return `Olá, tudo bem?${from} ${body} Se já tiver pago, por favor desconsidere. Obrigado!`;
}
