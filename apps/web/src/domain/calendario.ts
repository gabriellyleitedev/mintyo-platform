// Aba Calendário do Resultado: o que entrou, saiu e vence em cada dia, a semana e as contas
// que costumam se repetir e ainda não foram lançadas no mês.
import { reaisParaCentavos, type Centavos } from './dinheiro';
import { diferencaEmDias, type DataISO } from './datas';
import { isRealizado, somarDias } from './resumo';
import type { Lancamento } from '@/types/lancamento';

/** Mês no formato "AAAA-MM" */
export type MesISO = string;

export const mesDe = (data: DataISO): MesISO => data.slice(0, 7);

export interface Dia {
  data: DataISO;
  /** Fora do mês mostrado (dias de preenchimento da grade) */
  foraDoMes: boolean;
  entrou: Centavos;
  saiu: Centavos;
  /** Pendências do dia que ainda não venceram (ou vencem hoje) */
  aVencer: number;
  /** Pendências do dia que já passaram */
  atrasadas: number;
  itens: Lancamento[];
}

const centavos = (l: Lancamento) => reaisParaCentavos(l.valor);
const diaDaSemana = (data: DataISO) => new Date(`${data}T00:00:00Z`).getUTCDay();

/** Grade do mês, de domingo a sábado, com os dias vizinhos para completar as semanas. */
export function gradeDoMes(lancamentos: readonly Lancamento[], mes: MesISO, hoje: DataISO): Dia[] {
  const primeiro = `${mes}-01`;
  const inicio = somarDias(primeiro, -diaDaSemana(primeiro));
  const porDia = new Map<DataISO, Lancamento[]>();
  for (const l of lancamentos) porDia.set(l.data, [...(porDia.get(l.data) ?? []), l]);

  const dias: Dia[] = [];
  for (let data = inicio; ; data = somarDias(data, 1)) {
    if (dias.length % 7 === 0 && dias.length > 0 && mesDe(data) !== mes) break;
    const itens = porDia.get(data) ?? [];
    const dia: Dia = { data, foraDoMes: mesDe(data) !== mes, entrou: 0, saiu: 0, aVencer: 0, atrasadas: 0, itens };
    for (const l of itens) {
      if (!isRealizado(l)) {
        if (data < hoje) dia.atrasadas += 1;
        else dia.aVencer += 1;
      } else if (l.tipo === 'Entrada') dia.entrou += centavos(l);
      else if (l.tipo === 'Saída') dia.saiu += centavos(l);
    }
    dias.push(dia);
  }
  return dias;
}

export interface ResumoPeriodo {
  inicio: DataISO;
  fim: DataISO;
  entrou: Centavos;
  saiu: Centavos;
  /** Entradas e saídas pendentes no período (saídas negativas) */
  aVencer: Centavos;
  pendentes: number;
}

/** Semana (domingo a sábado) que contém `data`. */
export function semanaDe(data: DataISO): { inicio: DataISO; fim: DataISO } {
  const inicio = somarDias(data, -diaDaSemana(data));
  return { inicio, fim: somarDias(inicio, 6) };
}

/** Semana (domingo a sábado) que contém `data`. */
export function resumoDaSemana(lancamentos: readonly Lancamento[], data: DataISO): ResumoPeriodo {
  const { inicio, fim } = semanaDe(data);
  return resumoDoPeriodo(lancamentos, inicio, fim);
}

/** O que entrou, saiu e está pendente entre `inicio` e `fim` (inclusive, em qualquer ordem). */
export function resumoDoPeriodo(lancamentos: readonly Lancamento[], a: DataISO, b: DataISO): ResumoPeriodo {
  const [inicio, fim] = a <= b ? [a, b] : [b, a];
  const resumo: ResumoPeriodo = { inicio, fim, entrou: 0, saiu: 0, aVencer: 0, pendentes: 0 };
  for (const l of lancamentos) {
    if (l.data < inicio || l.data > fim || l.tipo === 'Investimento') continue;
    const valor = centavos(l);
    if (isRealizado(l)) {
      if (l.tipo === 'Entrada') resumo.entrou += valor;
      else resumo.saiu += valor;
    } else {
      resumo.pendentes += 1;
      resumo.aVencer += l.tipo === 'Entrada' ? valor : -valor;
    }
  }
  return resumo;
}

export interface ContaRecorrente {
  categoria: string;
  /** Dia do mês em que costuma sair (o do mês passado) */
  dia: number;
  /** Valor do mês passado */
  valor: Centavos;
  /** Data sugerida neste mês */
  data: DataISO;
}

/**
 * Saídas que apareceram nos dois meses anteriores e ainda não estão lançadas neste mês
 * (nem pagas, nem pendentes). Só faz sentido para o mês de hoje.
 */
export function contasEsquecidas(lancamentos: readonly Lancamento[], mes: MesISO, hoje: DataISO): ContaRecorrente[] {
  if (mes !== mesDe(hoje)) return [];
  const passado = mesDe(somarDias(`${mes}-01`, -1));
  const retrasado = mesDe(somarDias(`${passado}-01`, -1));
  const saidas = lancamentos.filter((l) => l.tipo === 'Saída');
  const chave = (l: Lancamento) => l.categoria.trim().toLocaleLowerCase('pt-BR');
  const em = (m: MesISO) => new Set(saidas.filter((l) => mesDe(l.data) === m).map(chave));
  const [noMes, noRetrasado] = [em(mes), em(retrasado)];

  const ultimoDoPassado = new Map<string, Lancamento>();
  for (const l of saidas) {
    if (mesDe(l.data) !== passado) continue;
    const atual = ultimoDoPassado.get(chave(l));
    if (!atual || l.data > atual.data) ultimoDoPassado.set(chave(l), l);
  }

  const ultimoDiaDoMes = diferencaEmDias(`${mes}-01`, `${mesDe(somarDias(`${mes}-28`, 4))}-01`);
  return [...ultimoDoPassado]
    .filter(([k]) => noRetrasado.has(k) && !noMes.has(k))
    .map(([, l]) => {
      const dia = Math.min(Number(l.data.slice(8, 10)), ultimoDiaDoMes);
      return { categoria: l.categoria, dia, valor: centavos(l), data: `${mes}-${String(dia).padStart(2, '0')}` };
    })
    .sort((a, b) => a.dia - b.dia || a.categoria.localeCompare(b.categoria, 'pt-BR'));
}
