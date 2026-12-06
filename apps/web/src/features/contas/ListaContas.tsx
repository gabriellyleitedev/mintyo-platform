import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarClock, Check, MessageCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { chargeMessage, rescheduleProblem, type BillGroup, type BillSide } from '../../../../api/src/domain/bills';
import { useLancamentos } from '@/context/LancamentosContext';
import { dataISOParaBR, dataLocalISO, diferencaEmDias } from '@/domain/datas';
import { formatarCentavos } from '@/domain/dinheiro';
import { toastComDesfazer } from '@/features/lancamentos/desfazer';
import { statusDoTipo } from '@/types/lancamento';
import { useRegistrarCobranca } from '@/features/hoje/useHoje';
import type { Conta } from './conta';

const GRUPOS = [
  { chave: 'overdue', titulo: 'Atrasadas' },
  { chave: 'dueToday', titulo: 'Vencem hoje' },
  { chave: 'next7Days', titulo: 'Próximos 7 dias' },
  { chave: 'later', titulo: 'Mais para a frente' },
] as const;

/** "venceu há 3 dias", "vence hoje", "em 5 dias" */
function prazo(data: string, hoje: string) {
  const dias = diferencaEmDias(hoje, data);
  if (dias < 0) return { texto: dias === -1 ? 'venceu ontem' : `venceu há ${-dias} dias`, atrasada: true };
  if (dias === 0) return { texto: 'vence hoje', atrasada: false };
  return { texto: dias === 1 ? 'vence amanhã' : `em ${dias} dias`, atrasada: false };
}

const inicial = (nome: string) => nome.trim().charAt(0).toLocaleUpperCase('pt-BR') || '?';

function LinhaConta({ c, hoje }: { c: Conta; hoje: string }) {
  const { atualizarLancamento } = useLancamentos();
  const registrar = useRegistrarCobranca();
  const [adiando, setAdiando] = useState(false);
  const l = c.lancamento;
  const entrada = l.tipo === 'Entrada';
  const nome = l.contato || l.categoria;
  const { texto, atrasada } = prazo(l.data, hoje);

  const concluir = () => {
    const dia = dataLocalISO();
    atualizarLancamento({ ...l, status: statusDoTipo(l.tipo, true), data: dia, dataDisplay: dataISOParaBR(dia) });
    toastComDesfazer(`${nome} marcado como ${entrada ? 'recebido' : 'pago'} hoje`, () => atualizarLancamento(l));
  };

  const adiar = (nova: string) => {
    const problema = rescheduleProblem(l.data, nova, hoje);
    if (problema) return void toast.error(problema);
    setAdiando(false);
    atualizarLancamento({ ...l, data: nova, dataDisplay: dataISOParaBR(nova) });
    toastComDesfazer(`Vencimento mudou para ${dataISOParaBR(nova)}`, () => atualizarLancamento(l));
  };

  const mensagem = () =>
    chargeMessage({ amount: c.amountCents, dueDate: l.data, today: hoje, reference: l.descricao || l.categoria, contact: l.contato });

  return (
    <motion.li layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 24 }} className="rounded-2xl bg-card border border-line p-3 md:p-3.5 flex flex-col md:flex-row md:items-center gap-2.5 md:gap-4">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <span
          aria-hidden="true"
          className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-sm font-semibold ${entrada ? 'bg-[#8ccf1d]/12 text-marca' : 'bg-fg/[0.06] text-fg-muted'}`}
        >
          {inicial(nome)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-fg truncate">{nome}</p>
          <p className="text-xs text-fg-subtle truncate">
            {[l.contato ? l.categoria : '', l.descricao, l.conta].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className={`text-sm font-semibold tabular-nums ${entrada ? 'text-marca' : 'text-fg'}`}>{formatarCentavos(c.amountCents)}</p>
          <p className={`text-[11px] ${atrasada ? 'text-red-400' : 'text-fg-subtle'}`} title={dataISOParaBR(l.data)}>
            {texto}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0 md:w-[230px]">
        {adiando ? (
          <label className="flex items-center gap-2 text-xs text-fg-muted">
            Nova data
            <input
              type="date"
              autoFocus
              min={hoje}
              defaultValue={l.data < hoje ? hoje : l.data}
              onChange={(e) => e.target.value && adiar(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setAdiando(false)}
              className="h-8 rounded-lg bg-fg/[0.05] border border-line px-2 text-xs text-fg outline-none focus:border-fg/25 [color-scheme:light_dark]"
            />
            <button type="button" onClick={() => setAdiando(false)} className="h-8 px-2 rounded-lg text-fg-subtle hover:text-fg">
              Cancelar
            </button>
          </label>
        ) : (
          <button type="button" onClick={() => setAdiando(true)} aria-label="Adiar o vencimento" title="Adiar o vencimento" className="h-9 sm:h-8 w-9 sm:w-8 rounded-full border border-line text-fg-muted hover:text-fg inline-flex items-center justify-center">
            <CalendarClock size={14} />
          </button>
        )}
        {entrada && (
          <a
            href={`https://wa.me/?text=${encodeURIComponent(mensagem())}`}
            onClick={() => void registrar(l.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 sm:h-8 px-3 rounded-full border border-line text-xs font-medium text-fg-muted hover:text-fg inline-flex items-center gap-1.5"
          >
            <MessageCircle size={13} /> Cobrar
          </a>
        )}
        <button type="button" onClick={concluir} className="h-9 sm:h-8 px-3 rounded-full bg-brand text-brand-ink text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-brand-strong">
          <Check size={13} /> {entrada ? 'Recebi' : 'Paguei'}
        </button>
      </div>
    </motion.li>
  );
}

function Grupo({ titulo, g, hoje, alerta }: { titulo: string; g: BillGroup<Conta>; hoje: string; alerta: boolean }) {
  if (!g.items.length) return null;
  return (
    <section aria-label={titulo}>
      <div className="flex items-baseline justify-between px-1 mb-2">
        <h3 className={`text-xs font-semibold uppercase tracking-[0.1em] ${alerta ? 'text-red-400' : 'text-fg-subtle'}`}>
          {titulo} <span className="ml-1 font-normal normal-case tracking-normal">{g.items.length}</span>
        </h3>
        <p className="text-xs text-fg-muted tabular-nums">{formatarCentavos(g.total)}</p>
      </div>
      <ul className="flex flex-col gap-2">
        <AnimatePresence initial={false}>
          {g.items.map((c) => <LinhaConta key={c.id} c={c} hoje={hoje} />)}
        </AnimatePresence>
      </ul>
    </section>
  );
}

/** Contas de um lado (a receber ou a pagar), do vencimento mais urgente para o mais distante */
export default function ListaContas({ lado, hoje, vazio }: { lado: BillSide<Conta>; hoje: string; vazio: string }) {
  if (!lado.total) {
    return (
      <div className="rounded-[22px] bg-card border border-line p-8 text-center">
        <span className="mx-auto w-12 h-12 rounded-full bg-[#8ccf1d]/12 text-marca flex items-center justify-center">
          <Check size={22} />
        </span>
        <p className="mt-3 text-sm text-fg-muted">{vazio}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      {GRUPOS.map(({ chave, titulo }) => <Grupo key={chave} titulo={titulo} g={lado[chave]} hoje={hoje} alerta={chave === 'overdue'} />)}
    </div>
  );
}

