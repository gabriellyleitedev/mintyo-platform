import { describe, expect, it } from 'vitest';
import { agruparConversas } from './conversas';

const conversa = (id: string, updatedAt: string) => ({ id, title: id, updatedAt });

describe('agruparConversas', () => {
  it('separa por quando foi a última mensagem, na ordem do mais novo', () => {
    const hoje = new Date(2026, 10, 30, 15, 0);
    const grupos = agruparConversas(
      [
        conversa('agora', new Date(2026, 10, 30, 9, 0).toISOString()),
        conversa('ontem', new Date(2026, 10, 29, 22, 0).toISOString()),
        conversa('semana', new Date(2026, 10, 25, 10, 0).toISOString()),
        conversa('antiga', new Date(2026, 9, 1, 10, 0).toISOString()),
      ],
      hoje,
    );
    expect(grupos.map((g) => [g.rotulo, g.conversas.map((c) => c.id)])).toEqual([
      ['Hoje', ['agora']],
      ['Ontem', ['ontem']],
      ['Últimos 7 dias', ['semana']],
      ['Mais antigas', ['antiga']],
    ]);
  });

  it('sem conversas, sem grupos', () => {
    expect(agruparConversas([])).toEqual([]);
  });
});
