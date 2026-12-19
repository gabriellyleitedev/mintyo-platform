import type { Lancamento } from '@/types/lancamento';
import { dataISOParaBR } from './datas';
import { reaisParaCentavos } from './dinheiro';

export interface ResumoDoMes {
  receitas: number;
  despesas: number;
  investimentos: number;
  resultado: number;
}

const limpo = (texto: string) => texto.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const reaisBR = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const ESTILO = `@page{size:A4;margin:14mm}body{font:11px system-ui,sans-serif;color:#111;margin:0}h1{font-size:18px;margin:0 0 2px}p{margin:0 0 12px;color:#555}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:4px 6px;border-bottom:1px solid #ddd;vertical-align:top}th{font-size:10px;color:#555}
tr{break-inside:avoid}.v{text-align:right;white-space:nowrap}.resumo{display:flex;gap:24px;margin:0 0 14px}.resumo b{display:block;font-size:14px}`;

/** Página pronta para o navegador salvar em PDF. O nome do documento vira o nome do arquivo */
export function relatorioDoContador(lancamentos: readonly Lancamento[], mes: string, resumo: ResumoDoMes, titulo: string): string {
  const doMes = lancamentos
    .filter((l) => l.data.startsWith(`${mes}-`))
    .sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id));
  const totais = [['Receitas', resumo.receitas], ['Despesas', resumo.despesas], ['Investimentos', resumo.investimentos], ['Resultado', resumo.resultado]] as const;
  const linhas = doMes.map((l) => `<tr><td>${dataISOParaBR(l.data)}</td><td>${limpo(l.descricao || l.contato || l.categoria)}</td><td>${limpo(l.categoria)}</td><td>${limpo(l.metodo === 'Dinheiro' ? 'Dinheiro' : l.conta)}</td><td>${limpo(l.status)}</td><td class="v">${l.tipo === 'Entrada' ? '' : '−'}${reaisBR(reaisParaCentavos(l.valor))}</td></tr>`);
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${limpo(titulo)}</title><style>${ESTILO}</style></head><body>
<h1>${limpo(titulo)}</h1><p>${doMes.length} lançamentos. O resumo considera só o que foi pago ou recebido.</p>
<div class="resumo">${totais.map(([nome, valor]) => `<div>${nome}<b>${reaisBR(valor)}</b></div>`).join('')}</div>
<table><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Banco</th><th>Situação</th><th class="v">Valor</th></tr></thead><tbody>${linhas.join('')}</tbody></table>
</body></html>`;
}
