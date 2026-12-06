import type { Lancamento } from '@/types/lancamento';
import { dataISOParaBR } from './datas';
import { reaisParaCentavos } from './dinheiro';

export interface ResumoDoMes {
  receitas: number;
  despesas: number;
  investimentos: number;
  resultado: number;
}

export const BOM = String.fromCharCode(0xfeff);

const COLUNAS = ['Data', 'Tipo', 'Situação', 'Categoria', 'Cliente ou fornecedor', 'Descrição', 'Banco', 'Forma de pagamento', 'Valor'];

const valor = (centavos: number) => `${centavos < 0 ? '-' : ''}${Math.floor(Math.abs(centavos) / 100)},${String(Math.abs(centavos) % 100).padStart(2, '0')}`;

function celula(texto: string): string {
  const numero = /^-?\d+,\d{2}$/.test(texto);
  const seguro = !numero && /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
  return /[;"\n\r]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
}

const linha = (campos: string[]) => campos.map(celula).join(';');

const realizado = (l: Lancamento) => l.status === 'Pago' || l.status === 'Executado';

/** Lançamentos do mês (AAAA-MM) em ordem de data e, no fim, o resumo do Resultado (centavos) */
export function planilhaDoContador(lancamentos: readonly Lancamento[], mes: string, resumo: ResumoDoMes): string {
  const doMes = lancamentos
    .filter((l) => l.data.startsWith(`${mes}-`))
    .sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id));

  const linhas = [
    linha(COLUNAS),
    ...doMes.map((l) =>
      linha([
        dataISOParaBR(l.data),
        l.tipo,
        realizado(l) ? (l.tipo === 'Entrada' ? 'Recebido' : l.tipo === 'Saída' ? 'Pago' : 'Aplicado') : l.tipo === 'Entrada' ? 'A receber' : l.tipo === 'Saída' ? 'A pagar' : 'Agendado',
        l.categoria,
        l.contato ?? '',
        l.descricao ?? '',
        l.metodo === 'Dinheiro' ? 'Dinheiro' : l.conta,
        l.metodo,
        valor(reaisParaCentavos(l.valor)),
      ]),
    ),
    '',
    linha(['Resumo do mês (só o que foi pago ou recebido)']),
    linha(['Receitas', valor(resumo.receitas)]),
    linha(['Despesas', valor(resumo.despesas)]),
    linha(['Investimentos', valor(resumo.investimentos)]),
    linha(['Resultado', valor(resumo.resultado)]),
  ];
  return `${BOM}${linhas.join('\r\n')}\r\n`;
}
