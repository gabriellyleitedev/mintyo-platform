import { describe, expect, it } from 'vitest';
import type { Lancamento } from '@/types/lancamento';
import {
  lancamentosDaCopia,
  categoriasComContagem,
  encontrarSaldoInicial,
  lancamentosParaCsv,
  lerBackup,
  montarBackup,
  renomearCategoria,
} from './dados';
import { iniciaisDe, interpretarPreferencias, PREFERENCIAS_PADRAO } from './preferencias';
import { novoIdLancamento } from '@/utils/id';

let proximoId = 1;
function lanc(parcial: Partial<Lancamento> & Pick<Lancamento, 'tipo' | 'valor' | 'data'>): Lancamento {
  return {
    id: novoIdLancamento(proximoId++),
    dataDisplay: '',
    categoria: 'Teste',
    status: parcial.tipo === 'Investimento' ? 'Executado' : 'Pago',
    metodo: 'Pix',
    conta: 'Nubank PJ',
    outroBanco: '',
    ...parcial,
  };
}

describe('cópia de segurança', () => {
  it('volta igual depois de salva', () => {
    const backup = montarBackup({ '@mintyo:lancamentos': [{ id: 1 }] }, new Date('2026-11-19T10:00:00Z'));
    expect(lerBackup(JSON.stringify(backup))).toEqual(backup);
  });

  it('recusa arquivos que não são do Mintyo', () => {
    expect(lerBackup('não é json')).toBeNull();
    expect(lerBackup(JSON.stringify({ dados: {} }))).toBeNull();
  });
});

describe('planilha', () => {
  it('usa ponto e vírgula, vírgula decimal, saída negativa e aspas quando precisa', () => {
    const csv = lancamentosParaCsv([
      lanc({ tipo: 'Saída', valor: 189.9, data: '2026-11-18', categoria: 'Luz; água' }),
      lanc({ tipo: 'Entrada', valor: 1500, data: '2026-11-19', categoria: 'Cliente', status: 'Pendente' }),
    ]);
    const linhas = csv.replace('﻿', '').split('\r\n');
    expect(linhas[0]).toBe('Data;Tipo;Descrição;Valor (R$);Situação;Forma de pagamento;Banco');
    expect(linhas[1]).toBe('19/11/2026;Entrada;Cliente;1500,00;A pagar/receber;Pix;Nubank PJ');
    expect(linhas[2]).toBe('18/11/2026;Saída;"Luz; água";-189,90;Pago/Recebido;Pix;Nubank PJ');
  });

  it('texto que começaria uma fórmula vira texto, e o valor negativo continua número', () => {
    const csv = lancamentosParaCsv([lanc({ tipo: 'Saída', valor: 12.5, data: '2026-11-20', categoria: '=HYPERLINK("x")' })]);
    const linha = csv.replace('﻿', '').split('\r\n')[1];
    expect(linha).toContain(`"'=HYPERLINK(""x"")"`);
    expect(linha).toContain(';-12,50;');
  });
});

describe('categorias', () => {
  const base = [
    lanc({ tipo: 'Saída', valor: 10, data: '2026-11-01', categoria: 'Energia' }),
    lanc({ tipo: 'Saída', valor: 10, data: '2026-11-02', categoria: 'energia' }),
    lanc({ tipo: 'Saída', valor: 10, data: '2026-11-03', categoria: 'Luz' }),
    lanc({ tipo: 'Entrada', valor: 10, data: '2026-11-03', categoria: 'Energia' }),
  ];

  it('conta por tipo, sem diferenciar maiúsculas', () => {
    expect(categoriasComContagem(base)[0]).toEqual({ nome: 'Energia', tipo: 'Saída', vezes: 2 });
  });

  it('renomeia só no tipo escolhido e junta com a existente', () => {
    const renomeado = renomearCategoria(base, 'Saída', 'energia', 'Luz');
    expect(renomeado.map((l) => l.categoria)).toEqual(['Luz', 'Luz', 'Luz', 'Energia']);
  });

  it('acha o saldo inicial', () => {
    const comSaldo = [...base, lanc({ tipo: 'Entrada', valor: 500, data: '2026-01-01', categoria: 'Saldo inicial' })];
    expect(encontrarSaldoInicial(comSaldo)?.valor).toBe(500);
    expect(encontrarSaldoInicial(base)).toBeNull();
  });
});

describe('preferências', () => {
  it('perfil antigo só com nome vira apelido e o resto fica no padrão', () => {
    const p = interpretarPreferencias({ nome: 'Ana' });
    expect(p.apelido).toBe('Ana');
    expect(p.bancos).toEqual(PREFERENCIAS_PADRAO.bancos);
  });

  it('descarta bancos repetidos e corrige o banco padrão', () => {
    const p = interpretarPreferencias({ bancos: ['Itaú', 'itaú', ' ', 'Inter'], bancoPadrao: 'Nubank PJ' });
    expect(p.bancos).toEqual(['Itaú', 'Inter']);
    expect(p.bancoPadrao).toBe('Itaú');
  });

  it('foto só aceita imagem embutida, nunca link externo', () => {
    expect(interpretarPreferencias({ foto: 'data:image/jpeg;base64,AAAA' }).foto).toBe('data:image/jpeg;base64,AAAA');
    expect(interpretarPreferencias({ foto: 'https://exemplo.com/foto.jpg' }).foto).toBe('');
  });

  it('gera iniciais do nome', () => {
    expect(iniciaisDe('Ana dos Santos Souza')).toBe('AS');
    expect(iniciaisDe('Ana')).toBe('A');
    expect(iniciaisDe('  ')).toBe('?');
  });
});

describe('lancamentosDaCopia', () => {
  const antigo = { id: 1763380800000, tipo: 'Saída', data: '2025-11-17', dataDisplay: '17/11/2025', categoria: ' Aluguel ', valor: 1500.5, status: 'Pago', metodo: 'Pix', conta: 'Nubank PJ', outroBanco: '' };

  it('converte o formato antigo: id numérico vira UUID v7 do mesmo instante', () => {
    const [l] = lancamentosDaCopia([antigo]);
    expect(l).toMatchObject({ tipo: 'Saída', valor: 1500.5, categoria: 'Aluguel', conta: 'Nubank PJ' });
    expect(l.id).toMatch(/^019a91af-aa00-7/);
  });

  it('mantém a ordem de cadastro dos ids antigos', () => {
    const [a, b] = lancamentosDaCopia([antigo, { ...antigo, id: antigo.id + 1000 }]);
    expect(a.id < b.id).toBe(true);
  });

  it('aceita cópias novas com UUID e valor em texto', () => {
    const id = '019a9204-6c00-7abc-8def-0123456789ab';
    expect(lancamentosDaCopia([{ ...antigo, id, valor: '1.500,50' }])[0]).toMatchObject({ id, valor: 1500.5 });
  });

  it('dinheiro vai para Espécie e nomes vazios ganham um padrão', () => {
    const [l] = lancamentosDaCopia([{ ...antigo, metodo: 'Dinheiro', conta: '', categoria: '   ' }]);
    expect(l).toMatchObject({ conta: 'Espécie', categoria: 'Sem categoria' });
  });

  it('deixa de fora itens estragados e repetidos', () => {
    const lista = lancamentosDaCopia([
      antigo,
      antigo,
      { ...antigo, id: 2, data: '2025-02-30' },
      { ...antigo, id: 3, valor: 0 },
      { ...antigo, id: 4, tipo: 'Transferência' },
      'lixo',
    ]);
    expect(lista).toHaveLength(1);
  });

  it('não quebra quando a cópia não tem lançamentos', () => {
    expect(lancamentosDaCopia(undefined)).toEqual([]);
  });
});

