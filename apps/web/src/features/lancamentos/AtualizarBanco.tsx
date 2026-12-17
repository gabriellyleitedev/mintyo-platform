import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Landmark } from 'lucide-react';
import toast from 'react-hot-toast';
import { atualizarDoBanco, bancoKey, buscarStatusBanco, previaDoBanco } from '@/api/banco';
import { catalogKeys } from '@/api/catalog';
import { dashboardKey, lancamentosKey } from '@/api/keys';
import Modal from '@/components/ui/Modal';
import { formatarMoeda } from '@/utils/formatters';

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export default function AtualizarBanco() {
  const queryClient = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const status = useQuery({ queryKey: [...bancoKey, 'status'], queryFn: ({ signal }) => buscarStatusBanco(signal), staleTime: 5 * 60_000, retry: false });
  const previa = useQuery({
    queryKey: [...bancoKey, 'previa'],
    queryFn: ({ signal }) => previaDoBanco(signal),
    enabled: aberto,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  const fechar = () => setAberto(false);

  const atualizar = useMutation({
    mutationFn: atualizarDoBanco,
    onSuccess: ({ imported }) => {
      for (const queryKey of [lancamentosKey, dashboardKey, catalogKeys.accounts, catalogKeys.categories]) void queryClient.invalidateQueries({ queryKey });
      toast.success(imported ? `${plural(imported, 'movimento trazido', 'movimentos trazidos')} do banco` : 'Tudo já estava atualizado');
      fechar();
    },
    onError: (erro) => toast.error(erro.message),
  });

  if (!status.data?.connected) return null;

  const contas = previa.data?.accounts ?? [];
  const novos = contas.reduce((total, c) => total + c.newEntries, 0);

  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted hover:text-fg transition-colors cursor-pointer">
        <Landmark size={14} /> Atualizar do banco
      </button>

      <Modal aberto={aberto} aoFechar={fechar} rotulo="Atualizar do banco">
        <div className="bg-surface border border-line rounded-[22px] p-5 flex flex-col gap-4 max-h-[85dvh]">
          <div>
            <h2 className="text-base font-medium text-fg">Atualizar do banco</h2>
            <p className="mt-1 text-xs text-fg-muted leading-snug">Traz as movimentações dos seus bancos conectados. Nada é gravado antes de você confirmar.</p>
          </div>

          {previa.isFetching && <p className="text-sm text-fg-muted">Falando com o banco...</p>}
          {previa.error && <p role="alert" className="text-sm text-red-400 leading-snug">{previa.error.message}</p>}

          {previa.data && !previa.isFetching && (
            <ul className="min-h-0 overflow-y-auto divide-y divide-line border-y border-line">
              {contas.map((conta) => (
                <li key={conta.name} className="py-3 flex flex-col gap-0.5">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-medium text-fg">{conta.name}{conta.isNew && <span className="ml-2 text-xs font-normal text-marca">novo</span>}</span>
                    {conta.balanceCents !== null && <span className="text-sm tabular-nums text-fg">{formatarMoeda(conta.balanceCents / 100)}</span>}
                  </span>
                  <span className="text-xs text-fg-subtle">
                    {conta.newEntries ? plural(conta.newEntries, conta.kind === 'CREDIT_CARD' ? 'compra nova' : 'movimento novo', conta.kind === 'CREDIT_CARD' ? 'compras novas' : 'movimentos novos') : 'Nada novo'}
                    {conta.upcoming > 0 && ` · ${plural(conta.upcoming, 'parcela futura a pagar', 'parcelas futuras a pagar')}`}
                    {conta.alreadyImported > 0 && ` · ${conta.alreadyImported} já na Mintyo`}
                  </span>
                  {conta.openingCents !== null && <span className="text-xs text-fg-subtle">Inclui um saldo inicial de {formatarMoeda(conta.openingCents / 100)}, para o saldo bater com o do banco</span>}
                </li>
              ))}
            </ul>
          )}

          <div className="flex gap-2">
            <button type="button" onClick={fechar} className="h-10 px-4 rounded-full text-sm text-fg-muted hover:text-fg hover:bg-fg/[0.06] transition-colors">Cancelar</button>
            <button
              type="button"
              disabled={!previa.data || previa.isFetching || atualizar.isPending}
              onClick={() => atualizar.mutate()}
              className="flex-1 h-10 rounded-full bg-brand text-brand-ink text-sm font-semibold hover:bg-brand-strong transition-colors disabled:opacity-40 disabled:pointer-events-none"
            >
              {atualizar.isPending ? 'Trazendo...' : novos ? `Trazer ${plural(novos, 'movimento', 'movimentos')}` : 'Atualizar'}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
