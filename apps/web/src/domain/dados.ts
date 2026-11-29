// Operações sobre os dados do usuário usadas em Configurações: cópia de segurança, planilha,
// categorias e saldo inicial.

import { normalizar } from './busca';
import { isOneOf, isRecord, textoOuVazio as texto } from '@/utils/storage';
import { converterValorDigitado } from '@/utils/formatters';
import { METODOS_PAGAMENTO, STATUS_INVESTIMENTO, STATUS_PAGAMENTO, TIPOS_LANCAMENTO, type Lancamento, type TipoLancamento } from '@/types/lancamento';
import { isDataISO } from './datas';
import { compararIdsDesc, novoIdLancamento } from '@/utils/id';

// ---------- Cópia de segurança ----------

const MARCA_BACKUP = 'treeyo-backup';

export interface Backup {
  tipo: typeof MARCA_BACKUP;
  versao: 1;
  criadoEm: string;
  /** Conteúdo de cada chave do storage, já interpretado como JSON */
  dados: Record<string, unknown>;
}

export function montarBackup(dados: Record<string, unknown>, agora = new Date()): Backup {
  return { tipo: MARCA_BACKUP, versao: 1, criadoEm: agora.toISOString(), dados };
}

/** Lê o arquivo de cópia; null se não for uma cópia do Mintyo. */
export function lerBackup(texto: string): Backup | null {
  try {
    const obj: unknown = JSON.parse(texto);
    if (!isRecord(obj) || obj.tipo !== MARCA_BACKUP || !isRecord(obj.dados)) return null;
    return { tipo: MARCA_BACKUP, versao: 1, criadoEm: typeof obj.criadoEm === 'string' ? obj.criadoEm : '', dados: obj.dados };
  } catch {
    return null;
  }
}

// ---------- Lançamentos da cópia ----------

const STATUS_VALIDOS = [...STATUS_PAGAMENTO, ...STATUS_INVESTIMENTO];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const nomeLimpo = (valor: unknown, padrao: string) => texto(valor).replace(/\s+/g, ' ').trim().slice(0, 60) || padrao;

// Cópias antigas (antes da API) têm id numérico (o instante do cadastro) e valor em reais. O id antigo vira
// um UUID v7 do mesmo instante, para a ordem de cadastro continuar igual.
function lancamentoDaCopia(item: unknown): Lancamento | null {
  if (!isRecord(item)) return null;
  const { id, tipo, status, metodo, valor } = item;
  if (!isOneOf(TIPOS_LANCAMENTO, tipo) || !isOneOf(STATUS_VALIDOS, status) || !isOneOf(METODOS_PAGAMENTO, metodo)) return null;
  const data = texto(item.data);
  const reais = typeof valor === 'number' ? valor : converterValorDigitado(texto(valor));
  if (!isDataISO(data) || !(reais > 0)) return null;

  return {
    id: typeof id === 'string' && UUID.test(id) ? id.toLowerCase() : novoIdLancamento(typeof id === 'number' && id > 0 ? id : undefined),
    tipo,
    status,
    metodo,
    valor: reais,
    data,
    dataDisplay: texto(item.dataDisplay),
    categoria: nomeLimpo(item.categoria, 'Sem categoria'),
    conta: metodo === 'Dinheiro' ? 'Espécie' : nomeLimpo(item.conta, 'Sem banco'),
    outroBanco: '',
  };
}

/** Lançamentos válidos de uma cópia; itens estragados ou repetidos ficam de fora. */
export function lancamentosDaCopia(dados: unknown): Lancamento[] {
  if (!Array.isArray(dados)) return [];
  // Repetido pelo id da cópia (o id antigo ganha um final aleatório ao virar UUID)
  const vistos = new Set<string>();
  const lista: Lancamento[] = [];
  for (const item of dados) {
    const l = lancamentoDaCopia(item);
    if (!l) continue;
    const original = isRecord(item) && (typeof item.id === 'number' || typeof item.id === 'string') ? String(item.id) : l.id;
    if (vistos.has(original)) continue;
    vistos.add(original);
    lista.push(l);
  }
  return lista;
}

// ---------- Planilha ----------

const STATUS_PLANILHA: Record<string, string> = { Pago: 'Pago/Recebido', Pendente: 'A pagar/receber', Executado: 'Investido', Agendado: 'Vai investir' };

const celula = (valor: string) => (/[";\n\r]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor);

// Planilha CSV no padrão brasileiro do Excel: separador ";", vírgula decimal e BOM no início (para os
// acentos abrirem certo).
export function lancamentosParaCsv(lancamentos: readonly Lancamento[]): string {
  const cabecalho = ['Data', 'Tipo', 'Descrição', 'Valor (R$)', 'Situação', 'Forma de pagamento', 'Banco'];
  const linhas = [...lancamentos]
    .sort((a, b) => b.data.localeCompare(a.data) || compararIdsDesc(a.id, b.id))
    .map((l) => [
      l.data.split('-').reverse().join('/'),
      l.tipo,
      l.categoria,
      (l.tipo === 'Saída' ? -l.valor : l.valor).toFixed(2).replace('.', ','),
      STATUS_PLANILHA[l.status] ?? l.status,
      l.metodo,
      l.conta,
    ].map(celula).join(';'));
  return '﻿' + [cabecalho.join(';'), ...linhas].join('\r\n');
}

// ---------- Categorias ----------

export interface CategoriaResumo {
  nome: string;
  tipo: TipoLancamento;
  vezes: number;
}

/** Categorias de cada tipo com quantas vezes foram usadas (mais usadas primeiro). */
export function categoriasComContagem(lancamentos: readonly Lancamento[]): CategoriaResumo[] {
  const mapa = new Map<string, CategoriaResumo>();
  for (const l of lancamentos) {
    const nome = l.categoria.trim();
    if (!nome) continue;
    const chave = `${l.tipo}|${normalizar(nome)}`;
    const atual = mapa.get(chave);
    if (atual) atual.vezes++;
    else mapa.set(chave, { nome, tipo: l.tipo, vezes: 1 });
  }
  return [...mapa.values()].sort((a, b) => b.vezes - a.vezes || a.nome.localeCompare(b.nome, 'pt-BR'));
}

// Troca o nome de uma categoria em todos os lançamentos do tipo (sem diferenciar acento/maiúscula).
export function renomearCategoria(lancamentos: readonly Lancamento[], tipo: TipoLancamento, de: string, para: string): Lancamento[] {
  const chave = normalizar(de);
  const novo = para.trim();
  if (!chave || !novo) return [...lancamentos];
  return lancamentos.map((l) => (l.tipo === tipo && normalizar(l.categoria) === chave ? { ...l, categoria: novo } : l));
}

// ---------- Saldo inicial ----------

/** Categoria do lançamento que representa o dinheiro que já existia ao começar */
export const CATEGORIA_SALDO_INICIAL = 'Saldo inicial';

export function encontrarSaldoInicial(lancamentos: readonly Lancamento[]): Lancamento | null {
  return lancamentos.find((l) => l.tipo === 'Entrada' && normalizar(l.categoria) === normalizar(CATEGORIA_SALDO_INICIAL)) ?? null;
}
