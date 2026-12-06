
import { reaisParaCentavos, type Centavos } from './dinheiro';
import { diferencaEmDias, type DataISO } from './datas';
import type { Lancamento } from '@/types/lancamento';

const centavos = (l: Lancamento): Centavos => reaisParaCentavos(l.valor);

export const isRealizado = (l: Lancamento): boolean => l.status === 'Pago' || l.status === 'Executado';
export const isPendente = (l: Lancamento): boolean => l.status === 'Pendente' || l.status === 'Agendado';

export function efeitoNoCaixa(l: Lancamento): Centavos {
  if (!isRealizado(l)) return 0;
  return l.tipo === 'Entrada' ? centavos(l) : -centavos(l);
}

export function saldoAte(lancamentos: readonly Lancamento[], ate: DataISO): Centavos {
  return lancamentos.reduce((soma, l) => (l.data <= ate ? soma + efeitoNoCaixa(l) : soma), 0);
}

export interface TotaisPeriodo {
  entradas: Centavos;
  saidas: Centavos;
  investimentos: Centavos;
  resultado: Centavos;
}

export function totaisDoPeriodo(lancamentos: readonly Lancamento[], inicio: DataISO, fim: DataISO): TotaisPeriodo {
  const totais = { entradas: 0, saidas: 0, investimentos: 0 };
  for (const l of lancamentos) {
    if (!isRealizado(l) || l.data < inicio || l.data > fim) continue;
    if (l.tipo === 'Entrada') totais.entradas += centavos(l);
    else if (l.tipo === 'Saída') totais.saidas += centavos(l);
    else totais.investimentos += centavos(l);
  }
  return { ...totais, resultado: totais.entradas - totais.saidas };
}

export const inicioDoMes = (data: DataISO): DataISO => `${data.slice(0, 8)}01`;

export function somarDias(data: DataISO, dias: number): DataISO {
  const [ano, mes, dia] = data.split('-').map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia + dias));
  return d.toISOString().slice(0, 10); // UTC aqui é proposital: a data foi montada em UTC
}

export interface PontoSerie {
  data: DataISO;
  saldo: Centavos;
  movimento: Centavos;
}

export function serieDeSaldo(lancamentos: readonly Lancamento[], hoje: DataISO, dias: number): PontoSerie[] {
  const inicio = somarDias(hoje, -(dias - 1));
  let saldo = saldoAte(lancamentos, somarDias(inicio, -1));

  const movimentoPorDia = new Map<DataISO, Centavos>();
  for (const l of lancamentos) {
    if (l.data < inicio || l.data > hoje) continue;
    movimentoPorDia.set(l.data, (movimentoPorDia.get(l.data) ?? 0) + efeitoNoCaixa(l));
  }

  return Array.from({ length: dias }, (_, i) => {
    const data = somarDias(inicio, i);
    const movimento = movimentoPorDia.get(data) ?? 0;
    saldo += movimento;
    return { data, saldo, movimento };
  });
}

export function saldoPrevisto(lancamentos: readonly Lancamento[], hoje: DataISO, dias: number): Centavos {
  const limite = somarDias(hoje, dias);
  const pendente = lancamentos
    .filter((l) => isPendente(l) && l.data <= limite)
    .reduce((s, l) => s + (l.tipo === 'Entrada' ? centavos(l) : -centavos(l)), 0);
  return saldoAte(lancamentos, hoje) + pendente;
}

export interface GrupoPendencia {
  itens: Lancamento[];
  total: Centavos;
}

export interface Pendencias {
  atrasadas: GrupoPendencia;
  vencemHoje: GrupoPendencia;
  proximos7Dias: GrupoPendencia;
}

export function pendencias(lancamentos: readonly Lancamento[], hoje: DataISO): Pendencias {
  const grupo = (filtro: (dias: number) => boolean): GrupoPendencia => {
    const itens = lancamentos
      .filter((l) => isPendente(l) && filtro(diferencaEmDias(hoje, l.data)))
      .sort((a, b) => a.data.localeCompare(b.data));
    return { itens, total: itens.reduce((s, l) => s + centavos(l), 0) };
  };

  return {
    atrasadas: grupo((dias) => dias < 0),
    vencemHoje: grupo((dias) => dias === 0),
    proximos7Dias: grupo((dias) => dias > 0 && dias <= 7),
  };
}
