import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquarePlus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { apagarConversa, conversasKey, listarConversas } from '@/api/assistente';
import { useAssistente } from './AssistenteContext';
import { agruparConversas } from './conversas';

// Histórico do chat: nova conversa no topo e as antigas por data. Tocar numa abre de novo.
export default function ListaConversas({ aoEscolher }: { aoEscolher: () => void }) {
  const queryClient = useQueryClient();
  const { conversaId, novaConversa, abrirConversa } = useAssistente();
  const { data: conversas = [] } = useQuery({ queryKey: conversasKey, queryFn: listarConversas });

  const apagar = useMutation({
    mutationFn: apagarConversa,
    onSuccess: (_, id) => {
      if (id === conversaId) novaConversa();
      void queryClient.invalidateQueries({ queryKey: conversasKey });
    },
    onError: (erro) => toast.error(erro.message),
  });

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="px-3 pt-5 pb-3">
        <button
          type="button"
          onClick={() => { novaConversa(); aoEscolher(); }}
          className="w-full h-10 px-3.5 rounded-xl bg-fg/[0.06] hover:bg-fg/[0.1] text-sm font-medium text-fg inline-flex items-center gap-2.5 transition-colors"
        >
          <MessageSquarePlus size={16} className="text-marca" /> Nova conversa
        </button>
      </div>

      <nav aria-label="Conversas anteriores" className="flex-1 min-h-0 overflow-y-auto px-3 pb-4 flex flex-col gap-4">
        {conversas.length === 0 && <p className="px-2 text-xs text-fg-subtle leading-relaxed">As conversas com a Mintyo ficam aqui para você voltar quando quiser.</p>}
        {agruparConversas(conversas).map((grupo) => (
          <div key={grupo.rotulo}>
            <p className="px-2 pb-1.5 text-[11px] font-medium text-fg-subtle">{grupo.rotulo}</p>
            <ul className="flex flex-col gap-0.5">
              {grupo.conversas.map((c) => {
                const ativa = c.id === conversaId;
                return (
                  <li key={c.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => { void abrirConversa(c.id); aoEscolher(); }}
                      aria-current={ativa ? 'true' : undefined}
                      className={`w-full text-left h-9 pl-2.5 pr-9 rounded-lg text-[13px] truncate transition-colors ${ativa ? 'bg-fg/[0.08] text-fg' : 'text-fg-muted hover:text-fg hover:bg-fg/[0.05]'}`}
                    >
                      {c.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => apagar.mutate(c.id)}
                      aria-label={`Apagar a conversa: ${c.title}`}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md flex items-center justify-center text-fg-subtle hover:text-red-400 hover:bg-red-500/10 opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 transition"
                    >
                      <Trash2 size={13} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}
