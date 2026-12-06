import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, Check, Lightbulb, MessageCircle, TrendingDown } from 'lucide-react';
import { chargeMessage } from '../../../../api/src/domain/bills';
import { ROUTES } from '@/constants/navigation';
import { useLancamentos } from '@/context/LancamentosContext';
import { dataISOParaBR, dataLocalISO } from '@/domain/datas';
import { formatarCentavos } from '@/domain/dinheiro';
import { toastComDesfazer } from '@/features/lancamentos/desfazer';
import { statusDoTipo } from '@/types/lancamento';
import { useRegistrarCobranca, type ActionItem, type TodayAction } from './useHoje';

const DESTINO: Record<TodayAction['target'], { rota: string; rotulo: string }> = {
  charge: { rota: `${ROUTES.contas}?aba=receber`, rotulo: 'Ver quem deve' },
  receivable: { rota: `${ROUTES.contas}?aba=receber`, rotulo: 'Ver contas a receber' },
  payable: { rota: `${ROUTES.contas}?aba=pagar`, rotulo: 'Ver contas a pagar' },
  cash: { rota: ROUTES.fluxoProjetado, rotulo: 'Ver os próximos meses' },
  statement: { rota: ROUTES.lancamento, rotulo: 'Ver no extrato' },
};

/** Uma conta da ação: cobrar no WhatsApp ou dar baixa sem sair da tela */
function Conta({ i, hoje, receber }: { i: ActionItem; hoje: string; receber: boolean }) {
  const { lancamentos, atualizarLancamento } = useLancamentos();
  const registrar = useRegistrarCobranca();
  const l = lancamentos.find((x) => x.id === i.id);
  const mensagem = () => chargeMessage({ amount: i.amount, dueDate: i.date, today: hoje, reference: i.description || i.category, contact: i.contact });

  const baixar = () => {
    if (!l) return;
    const dia = dataLocalISO();
    atualizarLancamento({ ...l, status: statusDoTipo(l.tipo, true), data: dia, dataDisplay: dataISOParaBR(dia) });
    toastComDesfazer(`${i.name} marcado como ${receber ? 'recebido' : 'pago'} hoje`, () => atualizarLancamento(l));
  };

  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-1.5 py-2 border-t border-line first:border-t-0">
      <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
        <p className="text-sm text-fg truncate">{i.name}</p>
        <p className="text-[11px] text-fg-subtle">
          {formatarCentavos(i.amount)} · {i.date < hoje ? 'venceu' : 'vence'} {dataISOParaBR(i.date)}
          {i.chargedOn && ` · cobrado em ${dataISOParaBR(i.chargedOn)}`}
        </p>
      </div>
      <div className="flex items-center gap-2 sm:ml-0">
      {receber && (
        <a
          href={`https://wa.me/?text=${encodeURIComponent(mensagem())}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void registrar(i.id)}
          className="h-8 px-3 rounded-full bg-brand text-brand-ink text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-brand-strong shrink-0"
        >
          <MessageCircle size={13} /> {i.chargedOn ? 'Cobrar de novo' : 'Cobrar'}
        </a>
      )}
      {l && (
        <button type="button" onClick={baixar} className="h-8 px-3 rounded-full border border-line text-xs font-medium text-fg-muted hover:text-fg inline-flex items-center gap-1.5 shrink-0">
          <Check size={13} /> {receber ? 'Recebi' : 'Paguei'}
        </button>
      )}
      </div>
    </li>
  );
}

// Cada ação responde três perguntas: o que está acontecendo, por que importa e o melhor a fazer
export default function Acao({ a, hoje, ordem }: { a: TodayAction; hoje: string; ordem: number }) {
  const ruim = a.tone === 'bad';
  const Icone = ruim ? AlertTriangle : TrendingDown;
  const receber = a.target === 'charge';
  const destino = DESTINO[a.target];

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(ordem, 6) * 0.06, type: 'spring', stiffness: 220, damping: 26 }}
      className={`rounded-[22px] bg-card border p-4 md:p-5 ${ruim ? 'border-red-400/30' : 'border-line'}`}
    >
      <div className="flex items-start gap-3">
        <span className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${ruim ? 'bg-red-500/12 text-red-400' : 'bg-amber-500/12 text-amber-400'}`}>
          <Icone size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-[15px] font-semibold text-fg leading-snug">{a.title}</h3>
            {!a.title.includes('R$') && (
              <span className="shrink-0 rounded-full bg-fg/[0.06] px-2.5 py-1 text-[11px] font-medium text-fg-muted tabular-nums whitespace-nowrap">
                R$ {Math.round(a.amount / 100).toLocaleString('pt-BR')}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-fg-muted leading-relaxed">{a.why}</p>
          <p className="mt-2.5 flex gap-2 rounded-2xl bg-[#8ccf1d]/[0.08] border border-[#8ccf1d]/20 px-3 py-2 text-sm text-fg leading-relaxed">
            <Lightbulb size={15} className="text-marca shrink-0 mt-0.5" />
            <span><span className="font-semibold">O melhor a fazer: </span>{a.todo}</span>
          </p>

          {a.items.length > 0 && (
            <ul className="mt-2">
              {a.items.slice(0, 4).map((i) => <Conta key={i.id} i={i} hoje={hoje} receber={receber} />)}
            </ul>
          )}

          <Link to={destino.rota} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-fg-muted hover:text-fg">
            {a.items.length > 4 ? `Ver as ${a.items.length}` : destino.rotulo} <ArrowRight size={13} />
          </Link>
        </div>
      </div>
    </motion.article>
  );
}
