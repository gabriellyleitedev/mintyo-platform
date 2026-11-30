import { describe, expect, it } from 'vitest';
import { chargeMessage, formatBrl, rescheduleProblem, spokenDate } from './bills.js';

describe('formatBrl e spokenDate', () => {
  it('formata em reais e a data por extenso', () => {
    expect(formatBrl(123456)).toBe('R$ 1.234,56');
    expect(spokenDate('2026-12-05')).toBe('5 de dezembro');
  });
});

describe('rescheduleProblem', () => {
  const hoje = '2026-11-30';

  it('aceita hoje ou depois, diferente do vencimento atual', () => {
    expect(rescheduleProblem('2026-11-25', '2026-11-30', hoje)).toBeNull();
    expect(rescheduleProblem('2026-12-05', '2026-12-20', hoje)).toBeNull();
  });

  it.each([
    ['2026-12-05', '2026-02-30', 'Data inválida, use AAAA-MM-DD'],
    ['2026-12-05', '2026-12-05', 'A conta já vence nesse dia'],
    ['2026-11-25', '2026-11-29', 'A nova data precisa ser hoje ou depois'],
    ['2026-12-05', '2027-12-01', 'Adie no máximo um ano para a frente'],
  ])('de %s para %s: %s', (atual, nova, erro) => {
    expect(rescheduleProblem(atual, nova, hoje)).toBe(erro);
  });
});

describe('chargeMessage', () => {
  const base = { amount: 720000, reference: 'Consultoria', businessName: 'Studio Ana' };

  it('antes do vencimento, lembra a data', () => {
    expect(chargeMessage({ ...base, dueDate: '2026-12-10', today: '2026-11-30' })).toBe(
      'Olá, tudo bem? Aqui é da Studio Ana. Passando para lembrar do pagamento de R$ 7.200,00 referente a Consultoria, com vencimento em 10 de dezembro. Se já tiver pago, por favor desconsidere. Obrigado!',
    );
  });

  it('no dia, diz que vence hoje', () => {
    expect(chargeMessage({ ...base, dueDate: '2026-11-30', today: '2026-11-30' })).toContain('vence hoje');
  });

  it('atrasada, diz quando venceu e pede para ver', () => {
    const texto = chargeMessage({ ...base, dueDate: '2026-11-25', today: '2026-11-30' });
    expect(texto).toContain('que venceu em 25 de novembro, ainda está em aberto');
  });

  it('sem nome da empresa, não se apresenta', () => {
    const texto = chargeMessage({ ...base, businessName: '  ', dueDate: '2026-12-10', today: '2026-11-30' });
    expect(texto.startsWith('Olá, tudo bem? Passando')).toBe(true);
  });
});
