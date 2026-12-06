import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertTriangle, Check, CircleAlert, Repeat, TrendingDown } from 'lucide-react';
import type { Forecast, ForecastItem, PaymentMethod } from '@/api/types';
import { ROUTES } from '@/constants/navigation';
import { useLancamentos } from '@/context/LancamentosContext';
import { dataISOParaBR } from '@/domain/datas';
import { formatarCentavos } from '@/domain/dinheiro';
import type { MetodoPagamento, TipoLancamento } from '@/types/lancamento';
import { revelarAoRolar } from '@/utils/animations';
import { novoIdLancamento } from '@/utils/id';
import { dataComDia, dataCurta } from './formato';

const card = 'rounded-[22px] bg-card border border-line p-5 flex flex-col min-w-0';
const METODO: Record<PaymentMethod, MetodoPagamento> = { PIX: 'Pix', DEBIT: 'Débito', CREDIT: 'Crédito', CASH: 'Dinheiro' };
const TIPO: Record<ForecastItem['type'], TipoLancamento> = { INCOME: 'Entrada', EXPENSE: 'Saída', INVESTMENT: 'Investimento' };

/** Avisos da previsão, do mais grave para o menos; cada um já diz o que fazer */
export function Avisos({ f }: { f: Forecast }) {
  return (
    <motion.section {...revelarAoRolar(0)} aria-label="Avisos" className={card}>
      <h2 className="text-[15px] font-medium text-fg">Avisos</h2>
      <p className="text-xs text-fg-subtle mt-0.5">O que a Mintyo viu pela frente</p>
      {f.alerts.length === 0 ? (
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-fg/[0.035] px-3 py-3">
          <span className="shrink-0 w-8 h-8 rounded-full bg-[#8ccf1d]/12 text-marca flex items-center justify-center"><Check size={15} /></span>
          <p className="text-[13px] text-fg">Nada preocupante até {dataCurta(f.until)}.</p>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {f.alerts.map((a) => {
            const Icone = a.kind === 'negative' ? TrendingDown : a.tone === 'bad' ? AlertTriangle : CircleAlert;
            return (
              <li key={a.kind} className="flex gap-3 rounded-2xl bg-fg/[0.035] px-3 py-3 min-w-0">
                <span className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${a.tone === 'bad' ? 'bg-red-500/12 text-red-400' : 'bg-amber-500/12 text-amber-500'}`}>
                  <Icone size={15} />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-fg">{a.title}</p>
                  <p className="mt-0.5 text-xs text-fg-muted leading-snug">{a.detail}</p>
                  {a.kind === 'overdue' && (
                    <Link to={ROUTES.lancamento} className="mt-1.5 inline-block text-xs font-medium text-fg underline underline-offset-2 hover:text-marca">Resolver nos lançamentos</Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </motion.section>
  );
}

const chave = (i: ForecastItem) => `${i.type}|${i.category}|${i.date}`;
const VISIVEIS = 6;

/** O que vem por aí: confirmados e prováveis, em ordem de data. Os prováveis podem ser lançados com um toque. */
export function OQueVem({ f }: { f: Forecast }) {
  const { adicionarLancamento, removerLancamento } = useLancamentos();
  const [feitos, setFeitos] = useState<Record<string, { item: ForecastItem; id: string }>>({});
  const [todos, setTodos] = useState(false);

  // Lançados nesta visita viram "confirmado" na API; aqui continuam no lugar, com o Desfazer
  const lista = [...f.items.filter((i) => !feitos[chave(i)]), ...Object.values(feitos).map((x) => x.item)]
    .filter((i, k, l) => l.findIndex((o) => chave(o) === chave(i)) === k)
    .sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount);
  const visiveis = todos ? lista : lista.slice(0, VISIVEIS);

  const lancar = (i: ForecastItem) => {
    const id = novoIdLancamento();
    const tipo = TIPO[i.type];
    adicionarLancamento({
      id, tipo, data: i.date, dataDisplay: dataISOParaBR(i.date), categoria: i.category, valor: i.amount / 100,
      status: tipo === 'Investimento' ? 'Agendado' : 'Pendente', metodo: METODO[i.paymentMethod], conta: i.account, outroBanco: '',
    });
    setFeitos((x) => ({ ...x, [chave(i)]: { item: i, id } }));
  };
  const desfazer = (i: ForecastItem) => {
    const feito = feitos[chave(i)];
    if (!feito) return;
    removerLancamento(feito.id);
    setFeitos((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== chave(i))));
  };

  return (
    <motion.section {...revelarAoRolar(1)} aria-label="O que vem por aí" className={card}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-medium text-fg">O que vem por aí</h2>
        <p className="text-xs text-fg-subtle tabular-nums">{lista.length} até {dataCurta(f.until)}</p>
      </div>
      <p className="text-xs text-fg-subtle mt-0.5">Contas que se repetem a Mintyo lança para você, com um toque</p>

      {lista.length === 0 ? (
        <p className="mt-4 text-sm text-fg-muted">Nada lançado nem previsto por enquanto.</p>
      ) : (
        <ul className="mt-4 flex flex-col divide-y divide-line">
          {visiveis.map((i) => {
            const feito = feitos[chave(i)];
            const entra = i.type === 'INCOME';
            return (
              <li key={chave(i)} className="py-2.5 flex items-center gap-3 min-w-0">
                <div className="hidden sm:block w-[76px] shrink-0">
                  <p className={`text-xs tabular-nums ${i.overdue ? 'text-red-400' : 'text-fg-muted'}`}>{dataComDia(i.date)}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-fg truncate">{i.category}</p>
                  <p className="text-[11px] text-fg-subtle flex items-center gap-1">
                    <span className={`sm:hidden tabular-nums ${i.overdue ? 'text-red-400' : ''}`}>{dataComDia(i.date)} ·</span>
                    {i.overdue ? <span className="text-red-400">Atrasada</span>
                      : feito ? <span className="text-marca">Lançada agora</span>
                        : i.certainty === 'confirmed' ? 'Confirmado'
                          : <><Repeat size={11} /> Provável</>}
                  </p>
                </div>
                <span className={`shrink-0 text-[13px] font-medium tabular-nums ${entra ? 'text-marca' : 'text-fg'}`}>
                  {entra ? '+' : '−'}{formatarCentavos(i.amount)}
                </span>
                <div className="shrink-0 sm:w-[76px] flex justify-end empty:hidden sm:empty:flex">
                  {feito ? (
                    <button type="button" onClick={() => desfazer(i)} className="text-xs font-medium text-fg-muted underline underline-offset-2 hover:text-fg">Desfazer</button>
                  ) : i.certainty === 'probable' ? (
                    <button type="button" onClick={() => lancar(i)} aria-label={`Lançar ${i.category} de ${dataCurta(i.date)}`} className="h-8 px-3 rounded-full bg-fg text-surface text-xs font-semibold hover:opacity-90 transition-opacity">
                      Lançar
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {lista.length > VISIVEIS && (
        <button type="button" onClick={() => setTodos((t) => !t)} className="mt-2 self-start text-xs font-medium text-fg-muted hover:text-fg">
          {todos ? 'Mostrar menos' : `Ver todos (${lista.length})`}
        </button>
      )}
    </motion.section>
  );
}
