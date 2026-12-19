import { describe, expect, it } from 'vitest';
import type { Lancamento } from '@/types/lancamento';
import { relatorioDoContador } from './contador';

const lancamento = (parcial: Partial<Lancamento>): Lancamento => ({
  id: 'a', tipo: 'Entrada', data: '2026-11-10', dataDisplay: '', categoria: 'Vendas', valor: 1500.5, status: 'Pago',
  metodo: 'Pix', conta: 'Nubank PJ', outroBanco: '', ...parcial,
});
const resumo = { receitas: 150050, despesas: 20000, investimentos: 0, resultado: 130050 };

describe('relatorioDoContador', () => {
  it('traz só o mês pedido, em ordem de data, com o título do arquivo', () => {
    const html = relatorioDoContador([
      lancamento({ id: 'b', data: '2026-11-20', tipo: 'Saída', descricao: 'Aluguel da sala' }),
      lancamento({ id: 'c', data: '2026-10-31', descricao: 'Outro mês' }),
      lancamento({ descricao: 'Pedido 12' }),
    ], '2026-11', resumo, 'Novembro');

    expect(html).toContain('<title>Novembro</title>');
    expect(html).toContain('2 lançamentos');
    expect(html).not.toContain('Outro mês');
    expect(html.indexOf('Pedido 12')).toBeLessThan(html.indexOf('Aluguel da sala'));
  });

  it('não deixa texto do banco virar código na página', () => {
    const html = relatorioDoContador([lancamento({ descricao: '<img src=x onerror=alert(1)>' })], '2026-11', resumo, 'Novembro');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });
});
