import type { Lancamento, MetodoPagamento } from '@/types/lancamento';
import { statusDoTipo } from '@/types/lancamento';
import { novoIdLancamento } from '@/utils/id';
import { dataISOParaBR } from './datas';

export interface MovimentoOfx {
  data: string;
  valorCentavos: number;
  descricao: string;
}

export function decodificarOfx(bytes: ArrayBuffer): string {
  const cabecalho = new TextDecoder('latin1').decode(bytes.slice(0, 400));
  const latino = /CHARSET:\s*1252|ENCODING:\s*(?:USASCII|LATIN)/i.test(cabecalho);
  try {
    return new TextDecoder(latino ? 'windows-1252' : 'utf-8', { fatal: !latino }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

const campo = (bloco: string, tag: string) => new RegExp(`<${tag}>[ \t]*([^<\r\n]*)`, 'i').exec(bloco)?.[1].trim() ?? '';

function emCentavos(texto: string): number | null {
  const limpo = texto.replace(/\s/g, '');
  const normal = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo;
  const n = Number(normal);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

export function lerOfx(texto: string): MovimentoOfx[] {
  const blocos = texto.match(/<STMTTRN>[\s\S]*?(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>|$)/gi) ?? [];
  const movimentos: MovimentoOfx[] = [];
  for (const bloco of blocos) {
    const dia = /^(\d{4})(\d{2})(\d{2})/.exec(campo(bloco, 'DTPOSTED'));
    const valorCentavos = emCentavos(campo(bloco, 'TRNAMT'));
    if (!dia || valorCentavos === null || valorCentavos === 0) continue;
    const descricao = (campo(bloco, 'MEMO') || campo(bloco, 'NAME')).replace(/\s+/g, ' ').slice(0, 200);
    movimentos.push({ data: `${dia[1]}-${dia[2]}-${dia[3]}`, valorCentavos, descricao });
  }
  return movimentos;
}

const metodoDe = (descricao: string): MetodoPagamento => (/pix/i.test(descricao) ? 'Pix' : /cr[eé]dito/i.test(descricao) ? 'Crédito' : 'Débito');
const chave = (data: string, tipo: string, centavos: number, conta: string) => `${data}|${tipo}|${centavos}|${conta}`;

/** O que ainda não está na lista: se o arquivo traz 2 iguais e já existe 1, entra só 1 */
export function novosDaImportacao(movimentos: readonly MovimentoOfx[], existentes: readonly Lancamento[], conta: string): Lancamento[] {
  const jaTem = new Map<string, number>();
  for (const l of existentes) {
    const k = chave(l.data, l.tipo, Math.round(l.valor * 100), l.conta);
    jaTem.set(k, (jaTem.get(k) ?? 0) + 1);
  }
  const novos: Lancamento[] = [];
  for (const m of movimentos) {
    const tipo = m.valorCentavos > 0 ? 'Entrada' : 'Saída';
    const centavos = Math.abs(m.valorCentavos);
    const k = chave(m.data, tipo, centavos, conta);
    const restam = jaTem.get(k) ?? 0;
    if (restam > 0) {
      jaTem.set(k, restam - 1);
      continue;
    }
    novos.push({
      id: novoIdLancamento(), tipo, data: m.data, dataDisplay: dataISOParaBR(m.data), categoria: 'Outros',
      valor: centavos / 100, status: statusDoTipo(tipo, true), metodo: metodoDe(m.descricao), conta, outroBanco: '',
      ...(m.descricao && { descricao: m.descricao }),
    });
  }
  return novos;
}
