import type { PaginaAssistente } from '@/api/assistente';

export const APRESENTACAO: readonly { pagina: PaginaAssistente; alvo: string; fala: string }[] = [
  { pagina: 'overview', alvo: 'overview.queue', fala: 'Esta é a visão geral. Aqui eu separo o que precisa da sua atenção hoje.' },
  { pagina: 'overview', alvo: 'overview.chart', fala: 'Este é o saldo, com a minha previsão para os próximos dias.' },
  { pagina: 'new_transaction', alvo: 'transactions.form', fala: 'No extrato você lança do seu jeito, ou pede para mim.' },
  { pagina: 'balance', alvo: 'balance.evolution', fala: 'Aqui você vê como o dinheiro andou mês a mês.' },
  { pagina: 'forecast', alvo: 'forecast.chart', fala: 'Eu também olho para a frente, para o caixa não te pegar de surpresa.' },
  { pagina: 'bills', alvo: 'bills.receivable', fala: 'Em contas, o que você tem a receber e a pagar. Eu ajudo até a cobrar.' },
  { pagina: 'result', alvo: 'result.cards', fala: 'E no lucro, quanto realmente sobrou no mês. É só me perguntar qualquer coisa.' },
];
