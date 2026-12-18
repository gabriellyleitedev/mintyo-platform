import { exemplos } from '../../domain/demo-data.js';
import type { IsoDate } from '../../domain/dates.js';
import { forecast } from '../../domain/forecast.js';
import { monthOf, monthResult } from '../../domain/result.js';
import { todayBoard } from '../../domain/today.js';

const reais = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const lista = (linhas: { category: string; amount: number }[]) => linhas.slice(0, 5).map((l) => `${l.category} ${reais(l.amount)}`).join('; ');

export function resumoDaDemo(hoje: IsoDate): string {
  let id = 0;
  const lancamentos = exemplos(hoje, () => String(++id)).map((l) => ({
    ...l, category: l.categoryName, account: l.accountName, contact: l.contactName ?? null,
    completedOn: l.status === 'COMPLETED' ? l.date : null, chargedOn: null,
  }));
  const previsao = forecast(lancamentos, hoje, 90);
  const quadro = todayBoard(lancamentos, hoje, forecast(lancamentos, hoje, 30).lowest);
  const mes = monthResult(lancamentos, monthOf(hoje));
  const abertas = lancamentos
    .filter((l) => l.status === 'PENDING')
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 12)
    .map((l) => `${l.date} ${l.type === 'INCOME' ? 'receber' : 'pagar'} ${reais(l.amountCents)} ${l.contact ?? l.category}`);

  return [
    `Hoje: ${hoje}. Saldo: ${reais(quadro.balance)}.`,
    `Mês atual: entrou ${reais(mes.income.total)}, saiu ${reais(mes.expenses.total)}, investido ${reais(mes.investments)}, resultado ${reais(mes.result)}.`,
    `Maiores receitas do mês: ${lista(mes.income.byCategory)}.`,
    `Maiores despesas do mês: ${lista(mes.expenses.byCategory)}.`,
    `O que pede atenção: ${quadro.actions.map((a) => `${a.title} (${a.why})`).join(' | ')}.`,
    `Contas em aberto: ${abertas.join('; ')}.`,
    `Previsão de 90 dias: saldo final ${reais(previsao.endBalance)}, menor saldo ${reais(previsao.lowest.balance)} em ${previsao.lowest.date}.`,
    'Bancos: Itaú e Nubank PJ.',
  ].join('\n');
}
