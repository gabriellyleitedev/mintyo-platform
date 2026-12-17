import { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileUp } from 'lucide-react';
import toast from 'react-hot-toast';
import { catalogKeys, ensureAccount, useAccounts } from '@/api/catalog';
import { importStatement, OFX_LIMITE_BYTES, paraBase64, previewStatement, type ItemExtrato } from '@/api/imports';
import { dashboardKey, lancamentosKey } from '@/api/keys';
import Modal from '@/components/ui/Modal';
import { useLancamentos } from '@/context/LancamentosContext';
import { dataISOParaBR } from '@/domain/datas';
import { BANCOS_SUGERIDOS } from '@/types/lancamento';
import { formatarMoeda } from '@/utils/formatters';

const marcadoDeInicio = (item: ItemExtrato) => item.status === 'new';

export default function ImportarExtrato() {
  const queryClient = useQueryClient();
  const { lancamentos } = useLancamentos();
  const { data: contas = [] } = useAccounts();
  const [aberto, setAberto] = useState(false);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [conta, setConta] = useState('');
  const [trocados, setTrocados] = useState<ReadonlySet<string>>(new Set());
  const arquivoRef = useRef<HTMLInputElement>(null);

  const bancos = useMemo(() => [...new Set([...contas.map((c) => c.name), ...BANCOS_SUGERIDOS])].filter((c) => c !== 'Espécie'), [contas]);

  const previa = useQuery({
    queryKey: ['previa-extrato', conta, arquivo?.name, arquivo?.size, arquivo?.lastModified],
    enabled: aberto && !!conta && !!arquivo,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const { id } = await ensureAccount(conta);
      const envio = { accountId: id, file: await paraBase64(arquivo!) };
      return { envio, ...(await previewStatement(envio, signal)) };
    },
  });

  const itens = previa.data?.items ?? [];
  const marcado = (item: ItemExtrato) => item.status !== 'imported' && marcadoDeInicio(item) !== trocados.has(item.externalId);
  const escolhidos = itens.filter(marcado);
  const soma = (tipo: ItemExtrato['type']) => escolhidos.filter((i) => i.type === tipo).reduce((t, i) => t + i.amountCents, 0) / 100;

  const fechar = () => {
    setAberto(false);
    setArquivo(null);
    setTrocados(new Set());
  };

  const importar = useMutation({
    mutationFn: () => {
      const { envio, fileHash } = previa.data!;
      return importStatement({
        ...envio,
        fileHash,
        skip: itens.filter((i) => i.status === 'new' && !marcado(i)).map((i) => i.externalId),
        include: itens.filter((i) => i.status === 'possible_duplicate' && marcado(i)).map((i) => i.externalId),
      });
    },
    onSuccess: ({ imported }) => {
      for (const queryKey of [lancamentosKey, dashboardKey, catalogKeys.accounts, catalogKeys.categories]) void queryClient.invalidateQueries({ queryKey });
      toast.success(`${imported} ${imported === 1 ? 'movimento importado' : 'movimentos importados'}`);
      fechar();
    },
    onError: (erro) => toast.error(erro.message),
  });

  const escolher = (escolhido: File | undefined) => {
    if (arquivoRef.current) arquivoRef.current.value = '';
    if (!escolhido) return;
    if (escolhido.size > OFX_LIMITE_BYTES) { toast.error('O arquivo passa de 2 MB. Baixe um período menor'); return; }
    setArquivo(escolhido);
    setTrocados(new Set());
  };

  const alternar = (id: string) => setTrocados((atual) => {
    const novo = new Set(atual);
    if (!novo.delete(id)) novo.add(id);
    return novo;
  });

  const detalhe = (item: ItemExtrato) => {
    if (item.status === 'imported') return 'Já importado';
    if (item.status === 'new') return '';
    const igual = lancamentos.find((l) => l.id === item.matchId);
    return igual ? `Parece com ${igual.descricao || igual.categoria}, de ${igual.dataDisplay}` : 'Parece repetido';
  };

  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted hover:text-fg transition-colors cursor-pointer">
        <FileUp size={14} /> Importar extrato do banco
      </button>

      <Modal aberto={aberto} aoFechar={fechar} rotulo="Importar extrato do banco">
        <div className="bg-surface border border-line rounded-[22px] p-5 flex flex-col gap-4 max-h-[85dvh]">
          <div>
            <h2 className="text-base font-medium text-fg">Importar extrato do banco</h2>
            <p className="mt-1 text-xs text-fg-muted leading-snug">No app ou site do seu banco, baixe o extrato em formato OFX. Nada é gravado antes de você confirmar.</p>
          </div>

          <div role="group" aria-label="De qual banco é o extrato?" className="flex flex-wrap gap-1.5">
            {bancos.map((banco) => (
              <button
                key={banco}
                type="button"
                aria-pressed={conta === banco}
                onClick={() => { setConta(banco); setTrocados(new Set()); }}
                className={`h-8 px-3 rounded-full border text-xs transition-colors cursor-pointer ${conta === banco ? 'border-brand bg-brand text-brand-ink font-semibold' : 'border-line text-fg-muted hover:text-fg hover:border-fg/30'}`}
              >
                {banco}
              </button>
            ))}
          </div>

          <input ref={arquivoRef} type="file" accept=".ofx,.OFX" className="hidden" onChange={(e) => escolher(e.target.files?.[0])} />
          <button type="button" onClick={() => arquivoRef.current?.click()} className="h-11 shrink-0 rounded-lg border border-dashed border-line text-sm text-fg-muted hover:text-fg hover:border-fg/30 transition-colors cursor-pointer truncate px-3">
            {arquivo?.name ?? 'Escolher arquivo .ofx'}
          </button>

          {previa.isFetching && <p className="text-sm text-fg-muted">Lendo o extrato...</p>}
          {previa.error && <p role="alert" className="text-sm text-red-400 leading-snug">{previa.error.message}</p>}

          {previa.data && !previa.isFetching && (
            <>
              {previa.data.warning && <p role="alert" className="text-sm text-amber-500 leading-snug">{previa.data.warning}</p>}
              <ul className="min-h-0 overflow-y-auto divide-y divide-line border-y border-line">
                {itens.map((item) => (
                  <li key={item.externalId}>
                    <label className={`flex items-center gap-3 py-2 ${item.status === 'imported' ? 'opacity-50' : 'cursor-pointer'}`}>
                      <input type="checkbox" checked={marcado(item)} disabled={item.status === 'imported'} onChange={() => alternar(item.externalId)} className="size-4 accent-[#8ccf1d]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-fg">{item.description || 'Sem descrição'}</span>
                        <span className="block truncate text-xs text-fg-subtle">{dataISOParaBR(item.date)}{detalhe(item) && ` · ${detalhe(item)}`}</span>
                      </span>
                      <span className={`shrink-0 text-sm tabular-nums ${item.type === 'INCOME' ? 'text-marca' : 'text-fg'}`}>
                        {item.type === 'INCOME' ? '+' : '−'}{formatarMoeda(item.amountCents / 100)}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-fg leading-snug">
                {escolhidos.length} de {itens.length} marcados: <span className="text-marca">+{formatarMoeda(soma('INCOME'))}</span> e <span>−{formatarMoeda(soma('EXPENSE'))}</span>.
                {previa.data.ignored > 0 && <span className="text-fg-subtle"> {previa.data.ignored} {previa.data.ignored === 1 ? 'linha ilegível ficou de fora' : 'linhas ilegíveis ficaram de fora'}.</span>}
              </p>
            </>
          )}

          <div className="flex gap-2">
            <button type="button" onClick={fechar} className="h-10 px-4 rounded-full text-sm text-fg-muted hover:text-fg hover:bg-fg/[0.06] transition-colors">Cancelar</button>
            <button
              type="button"
              disabled={!escolhidos.length || previa.isFetching || importar.isPending}
              onClick={() => importar.mutate()}
              className="flex-1 h-10 rounded-full bg-brand text-brand-ink text-sm font-semibold hover:bg-brand-strong transition-colors disabled:opacity-40 disabled:pointer-events-none"
            >
              {importar.isPending ? 'Importando...' : 'Importar'}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
