import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarClock, Check, ChevronLeft, ChevronRight, Repeat } from 'lucide-react';
import type { Journey, PaymentMethod } from '@/api/types';
import { useLancamentos } from '@/context/LancamentosContext';
import { dataISOParaBR } from '@/domain/datas';
import { formatarCentavos } from '@/domain/dinheiro';
import type { MetodoPagamento } from '@/types/lancamento';
import { revelarAoRolar } from '@/utils/animations';
import { novoIdLancamento } from '@/utils/id';
import { comSinal, dataExtensa, mesAno, mesCurto, mesExtenso } from './formato';

const METODO: Record<PaymentMethod, MetodoPagamento> = { PIX: 'Pix', DEBIT: 'Débito', CREDIT: 'Crédito', CASH: 'Dinheiro' };

/** Quantos meses reais aparecem antes da projeção */
const MESES_REAIS = 6;

/** Saldo real dos últimos meses (linha cheia) e a projeção dos próximos 6 (tracejada, área listrada) */
function Projecao({ j }: { j: Journey }) {
  const p = j.projection;
  if (!p) {
    return (
      <div>
        <h2 className="text-[15px] font-medium text-fg">Se continuar assim</h2>
        <p className="mt-2 text-sm text-fg-muted">A projeção aparece quando o primeiro mês fechar.</p>
      </div>
    );
  }

  const reais = j.months.slice(-MESES_REAIS).map((m) => ({ month: m.month, balance: m.endBalance }));
  const pontos = [...reais, ...p.points];
  const valores = pontos.map((x) => x.balance);
  const minimo = Math.min(0, ...valores);
  const maximo = Math.max(...valores, 1);
  const x = (i: number) => (i / (pontos.length - 1)) * 100;
  const y = (v: number) => 100 - ((v - minimo) / (maximo - minimo)) * 88 - 6;
  const linha = (de: number, ate: number) => pontos.slice(de, ate + 1).map((pt, k) => `${k === 0 ? 'M' : 'L'}${x(de + k)},${y(pt.balance)}`).join(' ');
  const hoje = reais.length - 1;
  const final = p.points.at(-1)!;
  const cai = p.monthlyResult < 0;
  // Área sob a projeção: polígono em % (listras de CSS, sem distorcer como num SVG esticado)
  const area = `polygon(${pontos.slice(hoje).map((pt, k) => `${x(hoje + k)}% ${y(pt.balance)}%`).join(', ')}, 100% 100%, ${x(hoje)}% 100%)`;

  return (
    <div className="flex flex-col min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-medium text-fg">Se continuar assim</h2>
          <p className="text-xs text-fg-subtle mt-0.5">
            Média de {comSinal(p.monthlyResult)} por mês nos últimos {Math.min(j.achievements.closedMonths, 3)} {Math.min(j.achievements.closedMonths, 3) === 1 ? 'mês' : 'meses'}
          </p>
        </div>
      </div>
      <p className="mt-3 text-xl font-semibold tracking-tight text-fg tabular-nums">
        {formatarCentavos(final.balance)}
        <span className="ml-2 text-xs font-normal text-fg-muted">em {mesAno(final.month)}</span>
      </p>

      <div className="relative mt-4 h-[140px] xl:h-[160px]" role="img" aria-label={`Saldo projetado: ${formatarCentavos(final.balance)} em ${mesExtenso(final.month)}`}>
        <div aria-hidden="true" className="absolute inset-0 listrado-grafico rounded-b-lg" style={{ clipPath: area }} />
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
          <line x1={x(hoje)} x2={x(hoje)} y1="0" y2="100" className="stroke-fg/15" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
          <path d={linha(0, hoje)} fill="none" className="stroke-fg" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          <path d={linha(hoje, pontos.length - 1)} fill="none" className="stroke-fg-muted" strokeWidth="2" strokeDasharray="5 5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {/* Pontos em HTML: redondos mesmo com o gráfico esticado */}
        <span aria-hidden="true" className="absolute w-2.5 h-2.5 -ml-[5px] -mt-[5px] rounded-full bg-fg ring-4 ring-card" style={{ left: `${x(hoje)}%`, top: `${y(pontos[hoje].balance)}%` }} />
        <span
          aria-hidden="true"
          className={`absolute w-3 h-3 -ml-1.5 -mt-1.5 rounded-full ring-2 ${cai ? 'bg-red-500 ring-red-500/40' : 'bg-[#8ccf1d] ring-[#8ccf1d]/40 shadow-[0_0_12px_rgba(140,207,29,0.8)]'}`}
          style={{ left: `${x(pontos.length - 1)}%`, top: `${y(final.balance)}%` }}
        />
      </div>
      <div className="relative mt-2 h-4 text-[10px] text-fg-subtle">
        <span className="absolute left-0">{mesCurto(pontos[0].month)}</span>
        <span className="absolute -translate-x-1/2 text-fg-muted" style={{ left: `${x(hoje)}%` }}>hoje</span>
        <span className="absolute right-0">{mesCurto(final.month)}</span>
      </div>
    </div>
  );
}

type Conta = Journey['recurring'][number];
const chave = (c: Conta) => `${c.category}|${c.date}`;

/**
 * A Mintyo faz por você: contas que se repetem todo mês. Com um toque ela lança a próxima
 * como pendente (e dá para desfazer). Por enquanto pergunta antes; lançar sozinha vem depois.
 */
function FazPorVoce({ j }: { j: Journey }) {
  const { adicionarLancamento, removerLancamento } = useLancamentos();
  // Feitas nesta visita: somem da lista da API depois de lançadas, mas o cartão fica com o "Desfazer"
  const [feitas, setFeitas] = useState<Record<string, { conta: Conta; id: string }>>({});
  const [dispensadas, setDispensadas] = useState<string[]>([]);
  const [indice, setIndice] = useState(0);

  const daApi = j.recurring.filter((c) => !feitas[chave(c)] && !dispensadas.includes(chave(c)));
  const lista = [...Object.values(feitas).map((f) => f.conta), ...daApi].sort((a, b) => a.date.localeCompare(b.date));
  const atual = lista[Math.min(indice, lista.length - 1)];
  const feita = atual ? feitas[chave(atual)] : undefined;

  const lancar = (c: Conta) => {
    const id = novoIdLancamento();
    adicionarLancamento({
      id, tipo: 'Saída', data: c.date, dataDisplay: dataISOParaBR(c.date), categoria: c.category,
      valor: c.amount / 100, status: 'Pendente', metodo: METODO[c.paymentMethod], conta: c.account, outroBanco: '',
    });
    setFeitas((f) => ({ ...f, [chave(c)]: { conta: c, id } }));
  };
  const desfazer = (c: Conta) => {
    const f = feitas[chave(c)];
    if (!f) return;
    removerLancamento(f.id);
    setFeitas((f) => Object.fromEntries(Object.entries(f).filter(([k]) => k !== chave(c))));
  };
  const dispensar = (c: Conta) => {
    setDispensadas((d) => [...d, chave(c)]);
    setIndice((i) => Math.max(0, Math.min(i, lista.length - 2)));
  };

  const seta = 'w-9 h-9 rounded-full flex items-center justify-center bg-fg/[0.06] text-fg-muted hover:text-fg hover:bg-fg/[0.1] transition-colors disabled:opacity-30 disabled:pointer-events-none';

  return (
    <div className="flex flex-col min-w-0">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-medium text-fg">A Mintyo faz por você</h2>
          <p className="text-xs text-fg-subtle mt-0.5">Você aprova, ela lança</p>
        </div>
        {lista.length > 1 && (
          <div className="shrink-0 flex gap-1.5">
            <button type="button" className={seta} aria-label="Anterior" disabled={indice === 0} onClick={() => setIndice((i) => i - 1)}><ChevronLeft size={17} /></button>
            <button type="button" className={seta} aria-label="Próxima" disabled={indice >= lista.length - 1} onClick={() => setIndice((i) => i + 1)}><ChevronRight size={17} /></button>
          </div>
        )}
      </div>

      {!atual ? (
        <div className="mt-4 rounded-2xl listrado-grafico p-4">
          <p className="text-sm text-fg-muted">Nada para fazer agora.</p>
          <p className="mt-1 text-xs text-fg-subtle leading-snug">Quando uma conta se repetir por 3 meses (aluguel, folha, Simples), a Mintyo oferece lançar a próxima para você.</p>
        </div>
      ) : (
        <div className="mt-4 relative min-h-[172px]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={chave(atual)}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.22 }}
              className="rounded-2xl bg-card-alt border border-line p-4 flex flex-col gap-3"
            >
              <div className="flex items-center gap-2 text-[11px] text-fg-subtle">
                <Repeat size={13} />
                Conta fixa · se repete há {atual.months} meses
              </div>
              <div>
                <p className="text-[15px] font-semibold text-fg">{atual.category}</p>
                <p className="text-xs text-fg-muted tabular-nums">{formatarCentavos(atual.amount)} · todo dia {Number(atual.date.slice(8, 10))} · {atual.account}</p>
              </div>

              {feita ? (
                <div className="flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2 text-xs text-fg min-w-0">
                    <span className="shrink-0 w-6 h-6 rounded-full bg-[#8ccf1d] text-[#06210a] flex items-center justify-center"><Check size={13} strokeWidth={3} /></span>
                    <span className="leading-snug">Lançada como pendente para {dataExtensa(atual.date)}</span>
                  </p>
                  <button type="button" onClick={() => desfazer(atual)} className="shrink-0 text-xs font-medium text-fg-muted underline underline-offset-2 hover:text-fg">Desfazer</button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => lancar(atual)}
                    className="h-9 px-4 rounded-full bg-fg text-surface text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
                  >
                    <CalendarClock size={14} /> Lançar a de {mesCurto(atual.date.slice(0, 7))}
                  </button>
                  <button type="button" onClick={() => dispensar(atual)} className="h-9 px-3 rounded-full text-xs text-fg-muted hover:text-fg hover:bg-fg/[0.06] transition-colors">
                    Agora não
                  </button>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
          {lista.length > 1 && (
            <div className="mt-3 flex justify-center gap-1.5" aria-hidden="true">
              {lista.map((c, i) => (
                <span key={chave(c)} className={`h-1.5 rounded-full transition-all ${i === indice ? 'w-4 bg-fg' : 'w-1.5 bg-fg/20'}`} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Coluna da direita (como no modelo): projeção em cima e as ações da Mintyo embaixo.
 *  No computador fica presa ao lado enquanto a página rola, logo abaixo da trilha. */
export default function PainelLateral({ j }: { j: Journey }) {
  return (
    <motion.aside
      {...revelarAoRolar(1)}
      aria-label="Projeção e ações"
      className="rounded-[28px] bg-card border border-line p-5 md:p-6 grid grid-cols-1 md:max-lg:grid-cols-2 gap-6 md:max-lg:gap-8 lg:flex lg:flex-col lg:sticky lg:top-[184px] min-w-0"
    >
      <Projecao j={j} />
      <div className="lg:pt-6 lg:border-t lg:border-line md:max-lg:border-l md:max-lg:border-line md:max-lg:pl-8 border-t border-line pt-6 md:max-lg:border-t-0 md:max-lg:pt-0">
        <FazPorVoce j={j} />
      </div>
    </motion.aside>
  );
}
