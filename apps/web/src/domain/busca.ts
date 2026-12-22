
import type { Lancamento } from '@/types/lancamento';
import { diferencaEmDias, type DataISO } from './datas';
import { reaisParaCentavos, type Centavos } from './dinheiro';

export type GrupoBusca = 'lancamento' | 'lembrete';

export type Momento = 'atrasado' | 'hoje' | 'proximo' | 'passado';

export interface ItemBuscavel {
  id: string;
  grupo: GrupoBusca;
  titulo: string;
  detalhe: string;
  contato?: string;
  data: DataISO;
  momento: Momento;
  pendente: boolean;
  valor?: Centavos;
  tipo?: Lancamento['tipo'];
  texto: string;
  dias: number;
}

export interface LembreteBuscavel {
  id: string;
  title: string;
  description: string;
  date: DataISO;
  time: string;
  completed: boolean;
}

const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function palavrasDoTermo(termo: string): string[] {
  return normalizar(termo.replace(/r\$/gi, ' ')).split(' ').filter((p) => p && !/^[-–—·.,]+$/.test(p));
}

function sinonimosDaData(iso: DataISO): string[] {
  const [ano, mes, dia] = iso.split('-');
  const nomeMes = MESES[Number(mes) - 1] ?? '';
  return [`${dia}/${mes}/${ano}`, `${dia}/${mes}`, nomeMes, nomeMes.slice(0, 3), ano];
}

function sinonimosDoValor(centavos: Centavos): string[] {
  const reais = Math.floor(centavos / 100);
  const cent = String(centavos % 100).padStart(2, '0');
  const comMilhar = reais.toLocaleString('pt-BR');
  return [`${reais},${cent}`, `${reais}.${cent}`, `${comMilhar},${cent}`, String(reais)];
}

const PALAVRAS_DO_MOMENTO: Record<Momento, string> = {
  atrasado: 'atrasado atrasada vencido vencida pendente',
  hoje: 'hoje',
  proximo: 'proximo proximos futuro agendado a vencer vai vencer',
  passado: 'passado anterior historico',
};

function momentoDe(data: DataISO, hoje: DataISO, realizado: boolean): Momento {
  if (data === hoje) return 'hoje';
  if (data > hoje) return 'proximo';
  return realizado ? 'passado' : 'atrasado';
}

export function indexarLancamentos(lancamentos: readonly Lancamento[], hoje: DataISO): ItemBuscavel[] {
  return lancamentos.map((l) => {
    const valor = reaisParaCentavos(l.valor);
    const realizado = l.status === 'Pago' || l.status === 'Executado';
    const momento = momentoDe(l.data, hoje, realizado);
    const titulo = l.descricao || l.categoria || l.tipo;
    const texto = normalizar([
      titulo, l.contato, l.tipo, l.status, l.metodo, l.conta, l.outroBanco,
      l.tipo === 'Entrada' ? 'receita recebimento venda' : l.tipo === 'Saída' ? 'despesa gasto pagamento conta' : 'aplicacao',
      ...sinonimosDaData(l.data), ...sinonimosDoValor(valor), PALAVRAS_DO_MOMENTO[momento],
    ].join(' '));
    return {
      id: `l-${l.id}`,
      grupo: 'lancamento' as const,
      titulo,
      contato: l.contato,
      detalhe: [l.contato, l.descricao ? l.categoria : '', l.tipo, l.metodo, l.status].filter(Boolean).join(' · '),
      data: l.data,
      momento,
      pendente: !realizado,
      valor,
      tipo: l.tipo,
      texto,
      dias: diferencaEmDias(hoje, l.data),
    };
  });
}

export function indexarLembretes(lembretes: readonly LembreteBuscavel[], hoje: DataISO): ItemBuscavel[] {
  return lembretes.map((r) => {
    const momento = momentoDe(r.date, hoje, r.completed);
    const texto = normalizar([
      r.title, r.description, r.time, 'lembrete', r.completed ? 'concluido feito' : 'aberto',
      ...sinonimosDaData(r.date), PALAVRAS_DO_MOMENTO[momento],
    ].join(' '));
    return {
      id: `r-${r.id}`,
      grupo: 'lembrete' as const,
      titulo: r.title || 'Lembrete',
      detalhe: [r.time, r.description].filter(Boolean).join(' · '),
      data: r.date,
      momento,
      pendente: !r.completed,
      texto,
      dias: diferencaEmDias(hoje, r.date),
    };
  });
}

export function casa(texto: string, palavras: readonly string[]): boolean {
  return palavras.every((p) => texto.includes(p));
}

export function buscar(itens: readonly ItemBuscavel[], termo: string): ItemBuscavel[] {
  const palavras = palavrasDoTermo(termo);
  if (palavras.length === 0) return [];
  const inicio = palavras.join(' ');
  const pontos = (item: ItemBuscavel) => {
    const titulo = normalizar(item.titulo);
    if (titulo.startsWith(inicio)) return 3;
    if (palavras.every((p) => titulo.includes(p))) return 2;
    return item.momento === 'atrasado' || item.momento === 'hoje' ? 1 : 0;
  };
  return itens
    .filter((item) => casa(item.texto, palavras))
    .map((item) => ({ item, pontos: pontos(item) }))
    .sort((a, b) => b.pontos - a.pontos || Math.abs(a.item.dias) - Math.abs(b.item.dias))
    .map(({ item }) => item);
}

export function proximosCompromissos(itens: readonly ItemBuscavel[], dias = 7): ItemBuscavel[] {
  return itens
    .filter((i) => i.pendente && i.dias <= dias)
    .sort((a, b) => a.dias - b.dias);
}

export interface ResumoDosAchados {
  quantidade: number;
  entradas: Centavos;
  saidas: Centavos;
  media: Centavos | null;
}

export function resumirAchados(itens: readonly ItemBuscavel[]): ResumoDosAchados {
  const lancs = itens.filter((i) => i.grupo === 'lancamento' && i.valor !== undefined);
  let entradas = 0;
  let saidas = 0;
  for (const l of lancs) {
    if (l.tipo === 'Entrada') entradas += l.valor ?? 0;
    else saidas += l.valor ?? 0;
  }
  const mesmoTipo = lancs.length > 0 && lancs.every((l) => (l.tipo === 'Entrada') === (lancs[0].tipo === 'Entrada'));
  return {
    quantidade: lancs.length,
    entradas,
    saidas,
    media: mesmoTipo ? Math.round((entradas + saidas) / lancs.length) : null,
  };
}
