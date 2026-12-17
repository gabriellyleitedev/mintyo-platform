import { describe, expect, it } from 'vitest';
import { ehDespedida } from './despedida';

describe('ehDespedida', () => {
  it.each([
    'tchau',
    'Tchau, Mint!',
    'pode desligar',
    'tá, pode desligar',
    'tá, não quero mais falar com você',
    'não quero mais conversar',
    'por hoje é só',
    'era só isso, valeu',
    'até mais',
    'até amanhã',
    'desliga',
    'obrigada',
    'muito obrigado',
    'valeu mesmo',
    'pode parar',
  ])('"%s" encerra', (fala) => {
    expect(ehDespedida(fala)).toBe(true);
  });

  it.each([
    'valeu, agora me diz o saldo',
    'obrigada, e quanto eu tenho a receber?',
    'quanto entrou hoje?',
    'não quero mais pagar essa conta',
    'pode lançar uma despesa de 50 reais',
    'até quando vence o aluguel?',
    'desliga a energia da conta de luz e me mostra o valor',
    '',
  ])('"%s" continua a conversa', (fala) => {
    expect(ehDespedida(fala)).toBe(false);
  });
});
