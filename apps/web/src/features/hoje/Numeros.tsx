import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { sameStretch } from '../../../../api/src/domain/result';
import { useLancamentos } from '@/context/LancamentosContext';
import { dataLocalISO } from '@/domain/datas';
import { formatarCentavos, reaisParaCentavos } from '@/domain/dinheiro';
import type { ResumoFinanceiro } from '@/features/dashboard/useResumoFinanceiro';
import { statusDoTipo, type Lancamento } from '@/types/lancamento';
import { animacaoDeCartao } from '@/utils/animations';
import { formatarDataCurta } from '@/utils/formatters';

export const CARTAO = 'rounded-[22px] border border-line bg-card max-lg:border-fg/[0.14] max-lg:bg-fg/[0.06] max-lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]';

const soma = (itens: readonly Lancamento[]) => itens.reduce((t, l) => t + reaisParaCentavos(l.valor), 0);

export function Folha({ titulo, aberto, aoFechar, children }: { titulo: string; aberto: boolean; aoFechar: () => void; children: React.ReactNode }) {
  return (
    <Modal aberto={aberto} aoFechar={aoFechar} rotulo={titulo}>
      <div className="rounded-[22px] max-md:rounded-b-none border border-fg/10 bg-surface/75 backdrop-blur-2xl">
        <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-fg/20 md:hidden" />
        <div className="flex items-start justify-between gap-3 px-5 pt-5">
          <h2 className="text-base font-medium text-fg leading-snug">{titulo}</h2>
          <button type="button" onClick={aoFechar} aria-label="Fechar" className="text-fg-subtle hover:text-fg cursor-pointer">
            <X size={16} />
          </button>
        </div>
        <div className="px-5 pt-3 pb-5">{children}</div>
      </div>
    </Modal>
  );
}

function Lista({ itens }: { itens: readonly Lancamento[] }) {
  if (!itens.length) return <p className="text-sm text-fg-subtle">Nada por aqui ainda.</p>;
  const categorias = new Map<string, number>();
  for (const l of itens) categorias.set(l.categoria, (categorias.get(l.categoria) ?? 0) + reaisParaCentavos(l.valor));
  const total = soma(itens);
  return (
    <>
      <p className="text-xs text-fg-muted leading-relaxed">
        Divisão do total: {[...categorias].sort((a, b) => b[1] - a[1]).map(([nome, v]) => `${nome} ${Math.round((v / total) * 100)}%`).join(' · ')}
      </p>
      <ul className="mt-3 divide-y divide-line border-t border-line">
        {[...itens].sort((a, b) => b.data.localeCompare(a.data)).map((l) => (
          <li key={l.id} className="flex items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-fg">{l.descricao || l.categoria}</p>
              <p className="text-[11px] text-fg-subtle">{formatarDataCurta(l.data)} · {l.categoria}</p>
            </div>
            <p className="text-sm tabular-nums text-fg">{formatarCentavos(reaisParaCentavos(l.valor))}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

function Variacao({ atual, antes, subirEhBom }: { atual: number; antes: number; subirEhBom: boolean }) {
  if (!antes) return null;
  const pct = ((atual - antes) / antes) * 100;
  const bom = pct >= 0 === subirEhBom;
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] tabular-nums ${bom ? 'text-marca' : 'text-red-400'}`}>
      <span className={`grid size-3.5 place-items-center rounded-full ${bom ? 'bg-[#8ccf1d]/15' : 'bg-red-500/15'}`}>
        {pct >= 0 ? <ArrowUp size={9} strokeWidth={3} /> : <ArrowDown size={9} strokeWidth={3} />}
      </span>
      {Math.abs(pct).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%
    </span>
  );
}

export function Numeros({ resumo }: { resumo: ResumoFinanceiro }) {
  const { lancamentos } = useLancamentos();
  const [aberto, setAberto] = useState<number | null>(null);
  const [pagina, setPagina] = useState(0);
  const hoje = dataLocalISO();
  const mes = hoje.slice(0, 7);
  const [ano, numero] = mes.split('-').map(Number);
  const passado = numero === 1 ? `${ano - 1}-12` : `${ano}-${String(numero - 1).padStart(2, '0')}`;
  const feitos = (tipo: Lancamento['tipo'], de: string) => lancamentos.filter((l) => l.tipo === tipo && l.data.startsWith(de) && !l.transferencia && l.status === statusDoTipo(tipo, true));
  const doMes = (tipo: Lancamento['tipo']) => feitos(tipo, mes);
  const ateHoje = (tipo: Lancamento['tipo']) => soma(feitos(tipo, passado).filter((l) => sameStretch(l.data, hoje)));
  const proximos = [...resumo.pendencias.vencemHoje.itens, ...resumo.pendencias.proximos7Dias.itens];
  const aReceber = proximos.filter((l) => l.tipo === 'Entrada');
  const { entradas, saidas, resultado } = resumo.mes;

  const numeros = [
    { rotulo: 'Entradas no mês', valor: entradas, nota: `Sobrou ${formatarCentavos(resultado)}`, itens: doMes('Entrada'), selo: <Variacao atual={entradas} antes={ateHoje('Entrada')} subirEhBom /> },
    { rotulo: 'Saídas no mês', valor: saidas, nota: entradas ? `${Math.round((saidas / entradas) * 100)}% do que entrou` : 'Nada entrou ainda', itens: doMes('Saída'), selo: <Variacao atual={saidas} antes={ateHoje('Saída')} subirEhBom={false} /> },
    { rotulo: 'A receber em 7 dias', valor: soma(aReceber), nota: `${formatarCentavos(soma(proximos.filter((l) => l.tipo === 'Saída')))} a pagar no período`, itens: aReceber, selo: <span className="text-[11px] text-fg-subtle">{aReceber.length} {aReceber.length === 1 ? 'conta' : 'contas'}</span> },
  ];

  return (
    <motion.div {...animacaoDeCartao(1)}>
    <div
      onScroll={(e) => setPagina(Math.round(e.currentTarget.scrollLeft / (e.currentTarget.scrollWidth / numeros.length)))}
      className="flex snap-x snap-mandatory scroll-pl-4 gap-3 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {numeros.map((n, i) => (
        <button key={n.rotulo} type="button" onClick={() => setAberto(i)} className={`${CARTAO} px-5 py-4 min-w-[78%] snap-start sm:min-w-0 text-left cursor-pointer hover:border-fg/20 transition-colors`}>
          <span className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.08em] text-fg-muted">{n.rotulo} {n.selo}</span>
          <span className="mt-2 block text-2xl font-semibold tracking-tight tabular-nums text-fg truncate">{formatarCentavos(n.valor)}</span>
          <span className="block text-xs text-fg-subtle truncate">{n.nota}</span>
        </button>
      ))}
    </div>
    <div aria-hidden className="mt-3 flex justify-center gap-1.5 sm:hidden">
      {numeros.map((n, i) => <span key={n.rotulo} className={`h-1.5 rounded-full transition-all ${i === pagina ? 'w-4 bg-fg/70' : 'w-1.5 bg-fg/20'}`} />)}
    </div>
      <Folha titulo={aberto === null ? '' : numeros[aberto].rotulo} aberto={aberto !== null} aoFechar={() => setAberto(null)}>
        {aberto !== null && <Lista itens={numeros[aberto].itens} />}
      </Folha>
    </motion.div>
  );
}
