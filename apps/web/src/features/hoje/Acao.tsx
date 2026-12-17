import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { chargeMessage } from '../../../../api/src/domain/bills';
import { ROUTES } from '@/constants/navigation';
import { useLancamentos } from '@/context/LancamentosContext';
import { dataISOParaBR, dataLocalISO } from '@/domain/datas';
import { formatarCentavos } from '@/domain/dinheiro';
import { toastComDesfazer } from '@/features/lancamentos/desfazer';
import { statusDoTipo } from '@/types/lancamento';
import { usePessoal } from '@/api/negocio';
import { useRegistrarCobranca, type ActionItem, type TodayAction } from './useHoje';

const DESTINO: Record<TodayAction['target'], { rota: string; rotulo: string }> = {
  charge: { rota: `${ROUTES.contas}?aba=receber`, rotulo: 'Ver quem deve' },
  receivable: { rota: `${ROUTES.contas}?aba=receber`, rotulo: 'Ver contas a receber' },
  payable: { rota: `${ROUTES.contas}?aba=pagar`, rotulo: 'Ver contas a pagar' },
  cash: { rota: ROUTES.fluxoProjetado, rotulo: 'Ver os próximos meses' },
  statement: { rota: ROUTES.lancamento, rotulo: 'Ver no extrato' },
};

function Conta({ i, hoje, receber }: { i: ActionItem; hoje: string; receber: boolean }) {
  const pessoal = usePessoal();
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
      {receber && !pessoal && (
        <a
          href={`https://wa.me/?text=${encodeURIComponent(mensagem())}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void registrar(i.id)}
          className="h-8 px-3 rounded-full border border-line text-marca text-xs font-medium inline-flex items-center hover:bg-fg/[0.05] shrink-0"
        >
          {i.chargedOn ? 'Cobrar de novo' : 'Cobrar'}
        </a>
      )}
      {l && (
        <button type="button" onClick={baixar} className="h-8 px-3 rounded-full text-xs text-fg-muted hover:text-fg hover:bg-fg/[0.05] shrink-0">
          {receber ? 'Recebi' : 'Paguei'}
        </button>
      )}
      </div>
    </li>
  );
}

export default function DetalheAcao({ a, hoje }: { a: TodayAction; hoje: string }) {
  const receber = a.target === 'charge';
  const destino = DESTINO[a.target];

  return (
    <>
      <p className="text-sm text-fg-muted leading-relaxed">{a.why}</p>
      <p className="mt-1 text-sm text-fg leading-relaxed">{a.todo}</p>

      {a.items.length > 0 && (
        <ul className="mt-3 border-t border-line">
          {a.items.map((i) => <Conta key={i.id} i={i} hoje={hoje} receber={receber} />)}
        </ul>
      )}

      <Link to={destino.rota} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-fg-muted hover:text-fg">
        {destino.rotulo} <ArrowRight size={13} />
      </Link>
    </>
  );
}
