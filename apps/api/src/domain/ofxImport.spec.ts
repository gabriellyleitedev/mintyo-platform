import { describe, expect, it } from 'vitest';
import type { OfxMovement } from './ofx.js';
import { accountWarning, externalIds, previewImport, type ExistingEntry } from './ofxImport.js';

const mov = (dados: Partial<OfxMovement> = {}): OfxMovement => ({ fitId: '1', date: '2026-12-10', amountCents: -5000, description: 'Luz', ...dados });
const ja = (dados: Partial<ExistingEntry> = {}): ExistingEntry => ({
  id: 'e1', accountId: 'itau', type: 'EXPENSE', status: 'COMPLETED', amountCents: 5000, date: '2026-12-10', externalId: null, deleted: false, ...dados,
});
const situacoes = (movimentos: OfxMovement[], existentes: ExistingEntry[]) => previewImport(movimentos, existentes, 'itau').map((i) => i.status);

describe('externalIds', () => {
  it('11. linhas iguais com FITIDs diferentes ganham identificadores diferentes', () => {
    const [a, b] = externalIds([mov({ fitId: '1' }), mov({ fitId: '2' })]);
    expect(a).not.toBe(b);
  });

  it('12. FITID repetido no arquivo, igual ou não, nunca repete o identificador', () => {
    const ids = externalIds([mov(), mov(), mov({ amountCents: -900 })]);
    expect(new Set(ids).size).toBe(3);
  });

  it('9. o mesmo movimento em outro download tem o mesmo identificador', () => {
    expect(externalIds([mov()])).toEqual(externalIds([mov({ description: 'LUZ - outro texto' })]));
  });
});

describe('previewImport', () => {
  const [id] = externalIds([mov()]);

  it('8. o que já foi importado aparece como importado', () => {
    expect(situacoes([mov()], [ja({ externalId: id })])).toEqual(['imported']);
  });

  it('9. períodos sobrepostos: só a diferença é nova', () => {
    expect(situacoes([mov(), mov({ fitId: '2', date: '2026-12-11' , amountCents: -700 })], [ja({ externalId: id })])).toEqual(['imported', 'new']);
  });

  it('13. mesmo movimento com FITID novo parece repetido', () => {
    expect(situacoes([mov({ fitId: 'outro' })], [ja({ externalId: id })])).toEqual(['possible_duplicate']);
  });

  it('14. lançamento manual perto da data, ou conta pendente em qualquer banco, parece repetido', () => {
    expect(situacoes([mov()], [ja({ date: '2026-12-08' })])).toEqual(['possible_duplicate']);
    expect(situacoes([mov()], [ja({ status: 'PENDING', accountId: 'nubank', date: '2026-12-15' })])).toEqual(['possible_duplicate']);
  });

  it('outro valor, outro tipo, outra conta ou longe na data é novo', () => {
    for (const troca of [{ amountCents: 5001 }, { type: 'INCOME' as const }, { accountId: 'nubank' }, { date: '2026-12-01' }]) {
      expect(situacoes([mov()], [ja(troca)])).toEqual(['new']);
    }
  });

  it('um lançamento existente só explica uma linha do arquivo', () => {
    expect(situacoes([mov({ fitId: '1' }), mov({ fitId: '2' })], [ja()])).toEqual(['possible_duplicate', 'new']);
  });

  it('15. importado e depois excluído continua como importado', () => {
    expect(situacoes([mov()], [ja({ externalId: id, deleted: true })])).toEqual(['imported']);
  });

  it('excluído à mão não conta como repetido', () => {
    expect(situacoes([mov()], [ja({ deleted: true })])).toEqual(['new']);
  });
});

describe('accountWarning', () => {
  it('22. avisa quando o banco do extrato não combina com a conta', () => {
    const aviso = (bankId: string | null, name: string, accountId: string | null = null, ofxAccountId: string | null = null) =>
      accountWarning({ bankId, accountId }, { name, ofxAccountId });
    expect(aviso('0341', 'Nubank PJ')).toContain('Itaú');
    expect(aviso('341', 'Itau pessoal')).toBeNull();
    expect(aviso(null, 'Nubank PJ')).toBeNull();
    expect(aviso('999', 'Nubank PJ')).toBeNull();
    expect(aviso('341', 'Itaú', '999-9', '12345-6')).toContain('outra conta');
    expect(aviso('341', 'Itaú', '12345-6', '12345-6')).toBeNull();
  });
});
