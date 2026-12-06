import { useMemo, useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '@/components/ui/Modal';
import SelectMintyo from '@/components/ui/SelectMintyo';
import { useLancamentos } from '@/context/LancamentosContext';
import { decodificarOfx, lerOfx, novosDaImportacao, type MovimentoOfx } from '@/domain/ofx';
import { formatarMoeda } from '@/utils/formatters';
import { BANCOS_SUGERIDOS } from '@/types/lancamento';

export default function ImportarExtrato() {
  const { lancamentos, substituirLancamentos } = useLancamentos();
  const [aberto, setAberto] = useState(false);
  const [movimentos, setMovimentos] = useState<MovimentoOfx[] | null>(null);
  const [nomeArquivo, setNomeArquivo] = useState('');
  const [conta, setConta] = useState('');
  const [salvando, setSalvando] = useState(false);
  const arquivoRef = useRef<HTMLInputElement>(null);

  const bancos = useMemo(() => [...new Set([...lancamentos.map((l) => l.conta), ...BANCOS_SUGERIDOS])].filter((c) => c && c !== 'Espécie'), [lancamentos]);
  const novos = useMemo(() => (movimentos && conta ? novosDaImportacao(movimentos, lancamentos, conta) : []), [movimentos, conta, lancamentos]);
  const entrou = novos.filter((l) => l.tipo === 'Entrada').reduce((t, l) => t + l.valor, 0);
  const saiu = novos.filter((l) => l.tipo === 'Saída').reduce((t, l) => t + l.valor, 0);

  const fechar = () => {
    setAberto(false);
    setMovimentos(null);
    setNomeArquivo('');
  };

  const escolher = async (arquivo: File | undefined) => {
    if (!arquivo) return;
    const lidos = lerOfx(decodificarOfx(await arquivo.arrayBuffer()));
    if (arquivoRef.current) arquivoRef.current.value = '';
    if (!lidos.length) { toast.error('Não encontrei movimentos nesse arquivo. Baixe o extrato do banco em formato OFX.'); return; }
    setNomeArquivo(arquivo.name);
    setMovimentos(lidos);
  };

  const importar = async () => {
    setSalvando(true);
    const ok = await substituirLancamentos([...novos, ...lancamentos]);
    setSalvando(false);
    if (!ok) return;
    toast.success(`${novos.length} ${novos.length === 1 ? 'movimento importado' : 'movimentos importados'}`);
    fechar();
  };

  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted hover:text-fg transition-colors cursor-pointer">
        <FileUp size={14} /> Importar extrato do banco
      </button>

      <Modal aberto={aberto} aoFechar={fechar} rotulo="Importar extrato do banco">
        <div className="bg-surface border border-line rounded-[22px] p-5 flex flex-col gap-4">
          <div>
            <h2 className="text-base font-medium text-fg">Importar extrato do banco</h2>
            <p className="mt-1 text-xs text-fg-muted leading-snug">No app ou site do seu banco, baixe o extrato em formato OFX e escolha o arquivo aqui. O que já está lançado não se repete.</p>
          </div>

          <SelectMintyo value={conta} onChange={setConta} options={bancos} placeholder="De qual banco é o extrato?" />

          <input ref={arquivoRef} type="file" accept=".ofx,.OFX" className="hidden" onChange={(e) => void escolher(e.target.files?.[0])} />
          <button type="button" onClick={() => arquivoRef.current?.click()} className="h-11 rounded-lg border border-dashed border-line text-sm text-fg-muted hover:text-fg hover:border-fg/30 transition-colors cursor-pointer truncate px-3">
            {nomeArquivo || 'Escolher arquivo .ofx'}
          </button>

          {movimentos && conta && (
            <p className="text-sm text-fg leading-snug">
              {novos.length === 0
                ? 'Tudo desse arquivo já está lançado.'
                : <>{novos.length} {novos.length === 1 ? 'movimento novo' : 'movimentos novos'}: <span className="text-marca">+{formatarMoeda(entrou)}</span> entraram e <span>−{formatarMoeda(saiu)}</span> saíram.</>}
              {movimentos.length > novos.length && novos.length > 0 && <span className="text-fg-subtle"> {movimentos.length - novos.length} já existiam.</span>}
            </p>
          )}

          <div className="flex gap-2">
            <button type="button" onClick={fechar} className="h-10 px-4 rounded-full text-sm text-fg-muted hover:text-fg hover:bg-fg/[0.06] transition-colors">Cancelar</button>
            <button
              type="button"
              disabled={!novos.length || salvando}
              onClick={() => void importar()}
              className="flex-1 h-10 rounded-full bg-brand text-brand-ink text-sm font-semibold hover:bg-brand-strong transition-colors disabled:opacity-40 disabled:pointer-events-none"
            >
              {salvando ? 'Importando...' : 'Importar'}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
