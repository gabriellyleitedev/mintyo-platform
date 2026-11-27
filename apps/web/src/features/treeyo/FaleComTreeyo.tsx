import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, Mic, X } from 'lucide-react';
import MarcaTreeyo from '@/site/componentes/MarcaTreeyo';

export interface Sugestao {
  pergunta: string;
  /** Resposta montada com os números da tela (até a IA ser ligada) */
  resposta: string;
}

interface Mensagem {
  de: 'voce' | 'treeyo';
  texto: string;
}

const AINDA_NAO =
  'Ainda não respondo perguntas livres: isso chega quando a conversa com a Treeyo for ligada em todo o sistema. Por enquanto, toque numa das sugestões.';

/**
 * PONTO DE LIGAÇÃO DA IA: hoje responde as sugestões com os números da tela.
 * Quando a Smart IA for ligada, esta função passa a chamar a API (com o assunto e a conversa).
 */
async function responder(pergunta: string, sugestoes: readonly Sugestao[]): Promise<string> {
  await new Promise((r) => setTimeout(r, 450));
  return sugestoes.find((s) => s.pergunta === pergunta)?.resposta ?? AINDA_NAO;
}

/**
 * Botão "Fale com a Treeyo": o mesmo da Smart IA da Visão Geral (verde com o microfone ao lado),
 * sem o cartão grande, que não cabe nas outras telas. O microfone também abre a conversa (voz vem com a IA).
 */
export function BotaoTreeyo({ aoAbrir, className = '' }: { aoAbrir: () => void; className?: string }) {
  return (
    <div className={`flex items-center group shrink-0 ${className}`}>
      <button
        type="button"
        onClick={aoAbrir}
        className="bg-gradient-to-r from-[#1fba11] to-[#158f0d] rounded-l-2xl w-36 h-12 text-white text-sm font-medium shadow-[0_0_25px_rgba(31,186,17,0.4)] transition-all duration-300 group-hover:shadow-[0_0_40px_rgba(31,186,17,0.7)] shrink-0"
      >
        Fale com a Treeyo
      </button>
      <button
        type="button"
        onClick={aoAbrir}
        aria-label="Falar com a Treeyo por voz"
        className="w-12 h-12 rounded-r-2xl bg-[#0f1f12] flex items-center justify-center border-l border-line shadow-[0_0_20px_rgba(31,186,17,0.8)] animate-pulse shrink-0"
      >
        <Mic className="text-marca w-5 h-5" />
      </button>
    </div>
  );
}

interface PainelProps {
  aberto: boolean;
  aoFechar: () => void;
  /** Do que a conversa trata: "o seu fluxo projetado" */
  assunto: string;
  sugestoes: readonly Sugestao[];
}

/** Painel de conversa com a Treeyo: lateral no computador, de baixo para cima no celular. */
export function PainelTreeyo({ aberto, aoFechar, assunto, sugestoes }: PainelProps) {
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const campoRef = useRef<HTMLInputElement>(null);
  const fimRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar();
    window.addEventListener('keydown', aoTeclar);
    const t = setTimeout(() => campoRef.current?.focus(), 250);
    return () => {
      window.removeEventListener('keydown', aoTeclar);
      clearTimeout(t);
    };
  }, [aberto, aoFechar]);

  useEffect(() => fimRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), [mensagens, pensando]);

  const perguntar = async (pergunta: string) => {
    if (!pergunta.trim() || pensando) return;
    setMensagens((m) => [...m, { de: 'voce', texto: pergunta.trim() }]);
    setTexto('');
    setPensando(true);
    const resposta = await responder(pergunta.trim(), sugestoes);
    setMensagens((m) => [...m, { de: 'treeyo', texto: resposta }]);
    setPensando(false);
  };
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    void perguntar(texto);
  };

  const jaPerguntadas = new Set(mensagens.filter((m) => m.de === 'voce').map((m) => m.texto));
  const restantes = sugestoes.filter((s) => !jaPerguntadas.has(s.pergunta));

  return createPortal(
    <AnimatePresence>
      {aberto && (
        <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="Fale com a Treeyo">
          {/* Fundo escurecido, sem desfoque (desfoque animado travava) */}
          <motion.div className="absolute inset-0 bg-black/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={aoFechar} />
          <motion.div
            className="absolute bg-card border border-line shadow-[0_24px_60px_var(--tema-sombra)] flex flex-col inset-x-0 bottom-0 h-[82dvh] rounded-t-[28px] md:inset-x-auto md:right-3 md:top-3 md:bottom-3 md:h-auto md:w-[400px] md:rounded-[28px]"
            initial={{ opacity: 0, y: 40, x: 0 }}
            animate={{ opacity: 1, y: 0, x: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
          >
            <div className="flex items-center gap-3 px-5 pt-5 pb-4 border-b border-line">
              <span className="w-9 h-9 rounded-full bg-[#1fba11] text-[#06210a] flex items-center justify-center shrink-0">
                <MarcaTreeyo className="w-4.5 h-4.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-medium text-fg">Fale com a Treeyo</p>
                <p className="text-xs text-fg-subtle truncate">Sobre {assunto}</p>
              </div>
              <button type="button" onClick={aoFechar} aria-label="Fechar" className="w-9 h-9 rounded-full flex items-center justify-center text-fg-muted hover:text-fg hover:bg-fg/[0.06]">
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-3" aria-live="polite">
              {mensagens.length === 0 && (
                <p className="text-sm text-fg-muted leading-relaxed">
                  Pergunte sobre {assunto}. A Treeyo responde com os seus números.
                </p>
              )}
              {mensagens.map((m, i) => (
                <div
                  key={i}
                  className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${m.de === 'voce' ? 'self-end bg-fg text-surface rounded-br-md' : 'self-start bg-fg/[0.05] text-fg rounded-bl-md'}`}
                >
                  {m.texto}
                </div>
              ))}
              {pensando && (
                <div className="self-start rounded-2xl rounded-bl-md bg-fg/[0.05] px-3.5 py-3 flex gap-1" aria-label="A Treeyo está respondendo">
                  {[0, 1, 2].map((n) => (
                    <motion.span key={n} className="w-1.5 h-1.5 rounded-full bg-fg-muted" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1, repeat: Infinity, delay: n * 0.15 }} />
                  ))}
                </div>
              )}
              <div ref={fimRef} />
            </div>

            {restantes.length > 0 && (
              <div className="px-5 pb-3 flex flex-wrap gap-2">
                {restantes.map((s) => (
                  <button
                    key={s.pergunta}
                    type="button"
                    disabled={pensando}
                    onClick={() => void perguntar(s.pergunta)}
                    className="text-left text-xs text-fg rounded-full border border-line px-3 py-1.5 hover:bg-fg/[0.05] disabled:opacity-50 transition-colors"
                  >
                    {s.pergunta}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={enviar} className="px-4 pb-4 pt-1">
              <div className="flex items-center gap-2 rounded-full bg-fg/[0.05] border border-line pl-4 pr-1.5 h-12 focus-within:border-marca/40 transition-colors">
                <input
                  ref={campoRef}
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  placeholder="Escreva sua pergunta"
                  aria-label="Sua pergunta"
                  className="flex-1 min-w-0 bg-transparent text-sm text-fg placeholder:text-fg-subtle focus:outline-none"
                />
                <button type="submit" aria-label="Enviar" disabled={!texto.trim() || pensando} className="w-9 h-9 rounded-full bg-fg text-surface flex items-center justify-center disabled:opacity-30 transition-opacity">
                  <ArrowUp size={16} />
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
