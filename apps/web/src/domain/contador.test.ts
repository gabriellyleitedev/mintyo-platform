import { describe, expect, it } from 'vitest';
import type { Lancamento } from '@/types/lancamento';
import { BOM, planilhaDoContador } from './contador';

const lancamento = (parcial: Partial<Lancamento>): Lancamento => ({
  id: 'a', tipo: 'Entrada', data: '2026-11-10', dataDisplay: '', categoria: 'Vendas', valor: 1500.5, status: 'Pago',
  metodo: 'Pix', conta: 'Nubank PJ', outroBanco: '', ...parcial,
});
const resumo = { receitas: 150050, despesas: 20000, investimentos: 0, resultado: 130050 };
const linhas = (csv: string) => csv.slice(BOM.length).trimEnd().split('\r\n');

describe('planilhaDoContador', () => {
  it('só o mês pedido, em ordem de data, com o resumo no fim', () => {
    const csv = planilhaDoContador([
      lancamento({ id: 'b', data: '2026-11-20', tipo: 'Saída', categoria: 'Aluguel', valor: 200, status: 'Pendente', contato: 'Imobiliária Centro' }),
      lancamento({ id: 'c', data: '2026-10-31' }),
      lancamento({ contato: 'Loja Bela Vista', descricao: 'Pedido 12' }),
    ], '2026-11', resumo);

    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(linhas(csv)).toEqual([
      'Data;Tipo;Situação;Categoria;Cliente ou fornecedor;Descrição;Banco;Forma de pagamento;Valor',
      '10/11/2026;Entrada;Recebido;Vendas;Loja Bela Vista;Pedido 12;Nubank PJ;Pix;1500,50',
      '20/11/2026;Saída;A pagar;Aluguel;Imobiliária Centro;;Nubank PJ;Pix;200,00',
      '',
      'Resumo do mês (só o que foi pago ou recebido)',
      'Receitas;1500,50',
      'Despesas;200,00',
      'Investimentos;0,00',
      'Resultado;1300,50',
    ]);
  });

  it('protege a planilha: aspas, ponto e vírgula e fórmulas viram texto', () => {
    const csv = planilhaDoContador([lancamento({ descricao: '=HYPERLINK("x")', contato: 'Silva; Filhos' })], '2026-11', resumo);
    expect(linhas(csv)[1]).toBe('10/11/2026;Entrada;Recebido;Vendas;"Silva; Filhos";"\'=HYPERLINK(""x"")";Nubank PJ;Pix;1500,50');
  });

  it('dinheiro vivo aparece como Dinheiro no banco e resultado negativo leva o sinal', () => {
    const csv = planilhaDoContador([lancamento({ metodo: 'Dinheiro', conta: 'Espécie' })], '2026-11', { ...resumo, resultado: -5 });
    expect(linhas(csv)[1]).toContain(';Dinheiro;Dinheiro;');
    expect(linhas(csv).at(-1)).toBe('Resultado;-0,05');
  });
});
