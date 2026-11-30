import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, History, X } from 'lucide-react';
import MarcaMintyo from '@/site/componentes/MarcaMintyo';
import { useAssistente } from './AssistenteContext';
import { CartaoNaTela } from './CartoesNaTela';
import ListaConversas from './ListaConversas';
import { CartaoRascunho } from './Presenca';

const SUGESTOES = ['Quanto entrou este mês?', 'Tenho conta atrasada?', 'Como fica meu caixa nos próximos 60 dias?', 'Qual foi meu maior gasto do mês?'];

/** Conversa por texto com o Assistente (quem prefere não falar). Aberta pelo campo da Smart IA. */
export default function ChatAssistente() {
  const { chatAberto, fecharChat, historico, pensandoTexto, enviarTexto, rascunhos, confirmar, descartar, ligado } = useAssistente();
  const [texto, setTexto] = useState('');
  // Celular: a lista de conversas ocupa a janela no lugar da conversa
  const [verLista, setVerLista] = useState(false);
  const campoRef = useRef<HTMLTextAreaElement>(null);
  const fimRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!chatAberto) return;
    const aoTeclar = (e: KeyboardEvent) => e.key === 'Escape' && fecharChat();
    window.addEventListener('keydown', aoTeclar);
    const t = setTimeout(() => campoRef.current?.focus(), 250);
    return () => {
      window.removeEventListener('keydown', aoTeclar);
      clearTimeout(t);
    };
  }, [chatAberto, fecharChat]);

  // Com chaves: no Chrome novo o scrollIntoView devolve uma Promise, e efeito só pode devolver a limpeza
  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [historico, pensandoTexto, rascunhos]);

  const enviar = (e?: FormEvent) => {
    e?.preventDefault();
    if (!texto.trim() || pensandoTexto) return;
    enviarTexto(texto);
    setTexto('');
  };

  return createPortal(
    <AnimatePresence>
      {chatAberto && (
        <div className="fixed inset-0 z-[90] flex items-end md:items-center justify-center" role="dialog" aria-modal="true" aria-label="Assistente da Mintyo">
          {/* Fundo escurecido, sem desfoque (desfoque animado travava) */}
          <motion.div className="absolute inset-0 bg-black/10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={fecharChat} />
          <motion.div
            className="vidro-apple relative w-full md:w-[min(980px,calc(100vw-48px))] h-[86dvh] md:h-[min(760px,calc(100dvh-64px))] rounded-t-[32px] md:rounded-[32px] flex overflow-hidden"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 30 }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
          >
            {/* Histórico: coluna à esquerda no computador; no celular, troca de lugar com a conversa */}
            <aside className={`${verLista ? 'flex' : 'hidden'} md:flex w-full md:w-[250px] shrink-0 flex-col border-r border-fg/[0.08]`}>
              <ListaConversas aoEscolher={() => setVerLista(false)} />
            </aside>

            <div className={`${verLista ? 'hidden' : 'flex'} md:flex flex-1 min-w-0 flex-col`}>
              <div className="flex items-center gap-3 px-5 md:px-6 pt-5 pb-4 border-b border-fg/[0.08]">
                <span className="w-9 h-9 rounded-full bg-[#0a160c] border border-[#8ccf1d]/50 text-[#8ccf1d] flex items-center justify-center shrink-0 shadow-[0_0_16px_rgba(140,207,29,0.35)]">
                  <MarcaMintyo className="w-4.5 h-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium text-fg">Assistente da Mintyo</p>
                  <p className="text-xs text-fg-subtle truncate">{ligado === false ? 'Ainda não foi ligado' : 'Responde com os seus números'}</p>
                </div>
                <button type="button" onClick={() => setVerLista(true)} aria-label="Conversas anteriores" className="md:hidden w-9 h-9 rounded-full flex items-center justify-center text-fg-muted hover:text-fg hover:bg-fg/[0.06]">
                  <History size={18} />
                </button>
                <button type="button" onClick={fecharChat} aria-label="Fechar" className="w-9 h-9 rounded-full flex items-center justify-center text-fg-muted hover:text-fg hover:bg-fg/[0.06]">
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 md:px-8 py-6 flex flex-col gap-4" aria-live="polite">
                {historico.length === 0 && (
                  <div className="my-auto flex flex-col items-center text-center gap-5">
                    <p className="text-xl md:text-2xl font-light text-fg">Como posso te ajudar?</p>
                    <div className="flex flex-wrap justify-center gap-2 max-w-lg">
                      {SUGESTOES.map((s) => (
                        <button key={s} type="button" onClick={() => enviarTexto(s)} className="text-xs text-fg rounded-full border border-line px-3.5 py-2 hover:bg-fg/[0.05] transition-colors">
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {historico.map((m, i) =>
                  m.role === 'user' ? (
                    <div key={i} className="self-end max-w-[82%] rounded-3xl rounded-br-lg bg-fg/[0.07] text-fg px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap">
                      {m.text}
                    </div>
                  ) : (
                    <div key={i} className="self-start max-w-[92%] flex gap-3">
                      <span className="mt-0.5 w-6 h-6 rounded-full bg-[#8ccf1d]/15 text-marca flex items-center justify-center shrink-0">
                        <MarcaMintyo className="w-3 h-3" />
                      </span>
                      <div className="min-w-0 flex flex-col gap-3">
                        <p className={`text-sm leading-relaxed whitespace-pre-wrap ${m.erro ? 'text-fg-muted' : 'text-fg'}`}>{m.text}</p>
                        {m.cartoes && m.cartoes.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {m.cartoes.map((c, n) => <CartaoNaTela key={`${c.kind}-${n}`} c={c} estilo="painel" ordem={n} />)}
                          </div>
                        )}
                      </div>
                    </div>
                  ),
                )}
                {pensandoTexto && (
                  <div className="self-start flex gap-3 items-center" aria-label="O Assistente está respondendo">
                    <span className="w-6 h-6 rounded-full bg-[#8ccf1d]/15 text-marca flex items-center justify-center shrink-0">
                      <MarcaMintyo className="w-3 h-3" />
                    </span>
                    <span className="flex gap-1">
                      {[0, 1, 2].map((n) => (
                        <motion.span key={n} className="w-1.5 h-1.5 rounded-full bg-fg-muted" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1, repeat: Infinity, delay: n * 0.15 }} />
                      ))}
                    </span>
                  </div>
                )}
                {rascunhos.map((r) => (
                  <CartaoRascunho key={r.id} r={r} aoConfirmar={() => confirmar(r.id)} aoDescartar={() => descartar(r.id)} />
                ))}
                <div ref={fimRef} />
              </div>

              <form onSubmit={enviar} className="px-4 md:px-6 pb-4 md:pb-5 pt-2">
                <div className="flex items-end gap-2 rounded-[26px] bg-fg/[0.06] border border-fg/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] pl-5 pr-2 py-2 focus-within:border-[#8ccf1d]/50 transition-colors">
                  <textarea
                    ref={campoRef}
                    rows={1}
                    value={texto}
                    maxLength={2000}
                    onChange={(e) => setTexto(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) enviar(e);
                    }}
                    placeholder="Pergunte qualquer coisa sobre o seu dinheiro"
                    aria-label="Sua pergunta"
                    className="flex-1 min-w-0 max-h-40 resize-none bg-transparent py-2 text-sm text-fg placeholder:text-fg-subtle focus:outline-none field-sizing-content"
                  />
                  <button type="submit" aria-label="Enviar" disabled={!texto.trim() || pensandoTexto} className="w-9 h-9 rounded-full bg-fg text-surface flex items-center justify-center disabled:opacity-30 transition-opacity shrink-0">
                    <ArrowUp size={16} />
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
