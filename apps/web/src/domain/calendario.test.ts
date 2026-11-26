import { describe, expect, it } from 'vitest';
import { contasEsquecidas, gradeDoMes, resumoDaSemana, resumoDoPeriodo, semanaDe } from './calendario';
import type { Lancamento, TipoLancamento } from '@/types/lancamento';

let n = 0;
function l(tipo: TipoLancamento, valor: number, data: string, categoria = 'Outros', pago = true): Lancamento {
  const status = tipo === 'Investimento' ? (pago ? 'Executado' : 'Agendado') : pago ? 'Pago' : 'Pendente';
  return { id: String(++n), tipo, valor, data, dataDisplay: '', categoria, status, metodo: 'Pix', conta: 'Banco', outroBanco: '' };
}

const HOJE = '2026-11-17';

describe('gradeDoMes', () => {
  const lista = [
    l('Entrada', 100, '2026-11-05'),
    l('Entrada', 50.5, '2026-11-05'),
    l('Saída', 20, '2026-11-05'),
    l('Investimento', 300, '2026-11-05'),
    l('Saída', 99, '2026-11-10', 'Aluguel', false),
    l('Entrada', 80, '2026-11-20', 'Vendas', false),
  ];
  const grade = gradeDoMes(lista, '2026-11', HOJE);

  it('começa no domingo e fecha semanas inteiras', () => {
    // 01/11/2026 é domingo; 30/11 é segunda, então vai até sábado 05/12
    expect(grade[0].data).toBe('2026-11-01');
    expect(grade.at(-1)?.data).toBe('2026-12-05');
    expect(grade).toHaveLength(35);
    expect(grade.at(-1)?.foraDoMes).toBe(true);
  });

  it('soma o que entrou e saiu pago no dia (investimento fica de fora)', () => {
    const dia5 = grade.find((d) => d.data === '2026-11-05')!;
    expect(dia5).toMatchObject({ entrou: 15050, saiu: 2000, aVencer: 0, atrasadas: 0 });
    expect(dia5.itens).toHaveLength(4);
  });

  it('separa pendências atrasadas das que ainda vão vencer', () => {
    expect(grade.find((d) => d.data === '2026-11-10')).toMatchObject({ atrasadas: 1, aVencer: 0 });
    expect(grade.find((d) => d.data === '2026-11-20')).toMatchObject({ atrasadas: 0, aVencer: 1 });
  });

  it('mês que começa no meio da semana tem dias do mês anterior', () => {
    const dez = gradeDoMes([], '2026-12', HOJE);
    expect(dez[0]).toMatchObject({ data: '2026-11-29', foraDoMes: true });
    expect(dez.length % 7).toBe(0);
  });
});

describe('resumoDaSemana', () => {
  it('semana de domingo a sábado, com o saldo das pendências', () => {
    const r = resumoDaSemana(
      [
        l('Entrada', 100, '2026-11-15'),
        l('Saída', 30, '2026-11-21'),
        l('Entrada', 50, '2026-11-18', 'Vendas', false),
        l('Saída', 20, '2026-11-19', 'Aluguel', false),
        l('Entrada', 999, '2026-11-22'), // domingo seguinte: fora
        l('Investimento', 999, '2026-11-16'),
      ],
      '2026-11-17',
    );
    expect(r).toEqual({ inicio: '2026-11-15', fim: '2026-11-21', entrou: 10000, saiu: 3000, aVencer: 3000, pendentes: 2 });
  });
});

describe('resumoDoPeriodo', () => {
  const lista = [
    l('Entrada', 100, '2026-11-03'),
    l('Saída', 40, '2026-11-09'),
    l('Entrada', 70, '2026-11-12', 'Vendas', false),
    l('Entrada', 999, '2026-11-13'), // fora
  ];

  it('soma o período inclusive, com as pontas em qualquer ordem', () => {
    const esperado = { inicio: '2026-11-03', fim: '2026-11-12', entrou: 10000, saiu: 4000, aVencer: 7000, pendentes: 1 };
    expect(resumoDoPeriodo(lista, '2026-11-03', '2026-11-12')).toEqual(esperado);
    expect(resumoDoPeriodo(lista, '2026-11-12', '2026-11-03')).toEqual(esperado);
  });

  it('um dia só', () => {
    expect(resumoDoPeriodo(lista, '2026-11-09', '2026-11-09')).toMatchObject({ entrou: 0, saiu: 4000 });
  });

  it('semanaDe vai de domingo a sábado', () => {
    expect(semanaDe('2026-11-17')).toEqual({ inicio: '2026-11-15', fim: '2026-11-21' });
    expect(semanaDe('2026-11-15')).toEqual({ inicio: '2026-11-15', fim: '2026-11-21' });
  });
});

describe('contasEsquecidas', () => {
  const historico = [
    l('Saída', 950, '2026-09-05', 'Aluguel'),
    l('Saída', 950, '2026-10-05', 'Aluguel'),
    l('Saída', 119.9, '2026-09-10', 'Internet'),
    l('Saída', 119.9, '2026-10-12', 'Internet'),
    l('Saída', 119.9, '2026-11-12', 'internet ', false), // já lançada (pendente) este mês
    l('Saída', 75.9, '2026-10-31', 'DAS'), // só um mês: não é recorrente
    l('Saída', 40, '2026-09-30', 'Frete'),
    l('Saída', 60, '2026-10-31', 'Frete'),
  ];

  it('sugere as saídas dos dois meses anteriores que faltam neste mês', () => {
    expect(contasEsquecidas(historico, '2026-11', HOJE)).toEqual([
      { categoria: 'Aluguel', dia: 5, valor: 95000, data: '2026-11-05' },
      { categoria: 'Frete', dia: 30, valor: 6000, data: '2026-11-30' },
    ]);
  });

  it('dia 31 vira o último dia de um mês mais curto', () => {
    const lista = [l('Saída', 10, '2026-12-31', 'Frete'), l('Saída', 10, '2027-01-31', 'Frete')];
    expect(contasEsquecidas(lista, '2027-02', '2027-02-10')[0]).toMatchObject({ dia: 28, data: '2027-02-28' });
  });

  it('não sugere nada em meses que não são o de hoje', () => {
    expect(contasEsquecidas(historico, '2026-10', HOJE)).toEqual([]);
  });
});
