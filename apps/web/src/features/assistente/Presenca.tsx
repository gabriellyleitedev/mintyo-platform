import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, MessageCircle, X } from 'lucide-react';
import toast from 'react-hot-toast';
import MarcaMintyo from '@/site/componentes/MarcaMintyo';
import { dataISOParaBR } from '@/domain/datas';
import { formatarCentavos } from '@/domain/dinheiro';
import Aura, { FAIXAS } from './Aura';
import { lerFaixas } from './nivel';
import { useAssistente, type ModoVoz, type Rascunho } from './AssistenteContext';
import { rotuloDoModo } from './rotulo';
import { useRegistrarCobranca } from '@/features/hoje/useHoje';
import { CartaoNaTela } from './CartoesNaTela';
import { useTheme } from '@/context/ThemeContext';

const TIPO = { INCOME: 'entrada', EXPENSE: 'saída', INVESTMENT: 'investimento' } as const;

const BOTAO_PRINCIPAL = 'h-9 px-3.5 rounded-full bg-brand text-brand-ink text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-brand-strong shrink-0';

function Descartar({ aoDescartar }: { aoDescartar: () => void }) {
  return (
    <button type="button" onClick={aoDescartar} aria-label="Descartar" className="w-9 h-9 rounded-full flex items-center justify-center text-fg-muted hover:text-fg hover:bg-fg/[0.06] shrink-0">
      <X size={16} />
    </button>
  );
}

/** Título e detalhe de cada coisa que espera o Confirmar */
function textos(r: Exclude<Rascunho, { kind: 'cobrar' }>): [string, string] {
  if (r.kind === 'lancar') {
    const d = r.draft;
    return [`Lançar ${TIPO[d.type]} de ${formatarCentavos(d.amountCents)}`, `${d.contact ? `${d.contact} · ` : ''}${d.category} · ${dataISOParaBR(d.date)} · ${d.account}${d.status === 'PENDING' ? (d.type === 'INCOME' ? ' · a receber' : ' · a pagar') : ''}`];
  }
  const c = r.conta;
  if (r.kind === 'pagar') {
    return [`Marcar como ${c.type === 'INCOME' ? 'recebido' : 'pago'}: ${formatarCentavos(c.amountCents)}`, `${c.contact || c.category} · venc. ${dataISOParaBR(c.date)} · ${c.account}`];
  }
  return [`Adiar ${c.contact || c.category} de ${formatarCentavos(c.amountCents)}`, `De ${dataISOParaBR(c.date)} para ${dataISOParaBR(r.data)}`];
}

// Cobrança: a mensagem pronta para revisar, copiar ou abrir no WhatsApp (a pessoa escolhe o contato lá)
function CartaoCobranca({ r, aoDescartar }: { r: Extract<Rascunho, { kind: 'cobrar' }>; aoDescartar: () => void }) {
  const registrar = useRegistrarCobranca();
  const copiar = () => {
    navigator.clipboard.writeText(r.mensagem).then(() => toast.success('Mensagem copiada'), () => toast.error('Não deu para copiar'));
  };
  return (
    <div className="vidro-apple rounded-[22px] p-3.5 flex flex-col gap-2.5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-fg font-medium truncate">Cobrar {formatarCentavos(r.conta.amountCents)}{r.conta.contact && ` de ${r.conta.contact}`}</p>
          <p className="text-xs text-fg-subtle truncate">{r.conta.description || r.conta.category} · venc. {dataISOParaBR(r.conta.date)}</p>
        </div>
        <Descartar aoDescartar={aoDescartar} />
      </div>
      <p className="rounded-2xl bg-fg/[0.04] border border-line px-3 py-2 text-xs leading-relaxed text-fg-muted">{r.mensagem}</p>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={copiar} className="h-9 px-3.5 rounded-full border border-line text-xs font-medium text-fg-muted hover:text-fg inline-flex items-center gap-1.5">
          <Copy size={14} /> Copiar
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(r.mensagem)}`} target="_blank" rel="noopener noreferrer" onClick={() => void registrar(r.conta.id)} className={BOTAO_PRINCIPAL}>
          <MessageCircle size={14} /> Abrir no WhatsApp
        </a>
      </div>
    </div>
  );
}

export function CartaoRascunho({ r, aoConfirmar, aoDescartar }: { r: Rascunho; aoConfirmar: () => void; aoDescartar: () => void }) {
  if (r.kind === 'cobrar') return <CartaoCobranca r={r} aoDescartar={aoDescartar} />;
  const [titulo, detalhe] = textos(r);
  return (
    <div className="vidro-apple rounded-[22px] p-3.5 flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-fg font-medium truncate">{titulo}</p>
        <p className="text-xs text-fg-subtle truncate">{detalhe}</p>
      </div>
      <Descartar aoDescartar={aoDescartar} />
      <button type="button" onClick={aoConfirmar} className={BOTAO_PRINCIPAL}>
        <Check size={14} /> Confirmar
      </button>
    </div>
  );
}

const BARRAS = 36;

// Reator estilo HUD: barras em volta do círculo dançam com o tom da voz e um anel tracejado gira.
function Orbe({ modo }: { modo: ModoVoz }) {
  const barras = useRef<(SVGLineElement | null)[]>([]);

  useEffect(() => {
    let quadro = 0;
    const suaves = new Array<number>(BARRAS).fill(0);
    const loop = (t: number) => {
      const faixas = lerFaixas(FAIXAS, modo === 'ouvindo');
      for (let i = 0; i < BARRAS; i++) {
        // Espelhado: o grave em cima e embaixo, o agudo nas laterais
        const angulo = (i / BARRAS) * 2;
        const f = Math.round(Math.abs(Math.sin(angulo * Math.PI)) * (FAIXAS - 1));
        const vivo = modo === 'pensando' ? 0.3 + 0.3 * Math.sin(t / 160 - i * 0.5) : 0.08 + 0.06 * Math.sin(t / 400 + i);
        const alvo = Math.min(1, faixas[f] + vivo);
        suaves[i] += (alvo - suaves[i]) * (alvo > suaves[i] ? 0.5 : 0.12);
        const el = barras.current[i];
        if (!el) continue;
        const a = (i / BARRAS) * Math.PI * 2;
        const r1 = 25, r2 = 25 + 2 + suaves[i] * 6;
        el.setAttribute('x1', String(32 + Math.cos(a) * r1));
        el.setAttribute('y1', String(32 + Math.sin(a) * r1));
        el.setAttribute('x2', String(32 + Math.cos(a) * r2));
        el.setAttribute('y2', String(32 + Math.sin(a) * r2));
        el.setAttribute('stroke-opacity', String(0.35 + suaves[i] * 0.65));
      }
      quadro = requestAnimationFrame(loop);
    };
    quadro = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(quadro);
  }, [modo]);

  return (
    <span className="relative w-16 h-16 -my-2 -ml-1 shrink-0 flex items-center justify-center">
      <svg viewBox="0 0 64 64" className="absolute inset-0 w-16 h-16" aria-hidden="true">
        {Array.from({ length: BARRAS }, (_, i) => (
          <line key={i} ref={(el) => { barras.current[i] = el; }} stroke="#b5ec4a" strokeWidth="1.6" strokeLinecap="round" />
        ))}
      </svg>
      <motion.svg
        viewBox="0 0 64 64"
        className="absolute inset-0 w-16 h-16"
        aria-hidden="true"
        animate={{ rotate: 360 }}
        transition={{ duration: modo === 'pensando' ? 2.5 : 8, repeat: Infinity, ease: 'linear' }}
      >
        <circle cx="32" cy="32" r="22.5" fill="none" stroke="#8ccf1d" strokeOpacity="0.7" strokeWidth="1" strokeDasharray="2 4 10 4" />
      </motion.svg>
      <span className="relative w-10 h-10 rounded-full bg-[#0a160c] border border-[#8ccf1d]/50 text-[#8ccf1d] flex items-center justify-center shadow-[0_0_24px_rgba(140,207,29,0.55),inset_0_0_12px_rgba(140,207,29,0.25)]">
        <MarcaMintyo className="w-4.5 h-4.5" />
      </span>
    </span>
  );
}

/** Assistente por voz em cima da página: luz verde na borda, a ilha com a legenda, a setinha, os cards e o que espera o Confirmar. */
export default function Presenca() {
  const { modo, legenda, encerrarVoz, rascunhos, confirmar, descartar, cursor, destaque, chatAberto, telaCheia, cartoes, nomeIA } = useAssistente();
  const { tema } = useTheme();
  // Na Central da IA a voz começa em tela cheia (Imersivo); no resto, fica aqui por cima da página
  const ativo = modo !== 'parado' && !telaCheia;
  const imersivo = modo !== 'parado' && telaCheia;

  return createPortal(
    <>
      {/* A luz: neon vivo em volta da tela inteira */}
      <AnimatePresence>{ativo && <Aura key="aura" modo={modo} />}</AnimatePresence>

      {/* Ponto que o Assistente está mostrando */}
      <AnimatePresence>
        {destaque && (
          <motion.div
            key="destaque"
            aria-hidden="true"
            className="fixed z-[96] pointer-events-none rounded-[22px] ring-2 ring-[#8ccf1d] shadow-[0_0_30px_rgba(140,207,29,0.45)]"
            style={{ left: destaque.left - 6, top: destaque.top - 6, width: destaque.width + 12, height: destaque.height + 12 }}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          />
        )}
      </AnimatePresence>

      {/* A setinha que "usa" o sistema */}
      <AnimatePresence>
        {cursor && (
          <motion.div
            key="cursor"
            aria-hidden="true"
            className="fixed left-0 top-0 z-[97] pointer-events-none"
            initial={{ opacity: 0, x: cursor.x, y: cursor.y }}
            animate={{ opacity: 1, x: cursor.x, y: cursor.y, scale: cursor.clicando ? 0.82 : 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 120, damping: 20, mass: 0.9 }}
          >
            {cursor.clicando && (
              <motion.span className="absolute -left-4 -top-4 w-8 h-8 rounded-full bg-[#8ccf1d]/40" initial={{ scale: 0.3, opacity: 1 }} animate={{ scale: 1.6, opacity: 0 }} transition={{ duration: 0.45 }} />
            )}
            <svg width="26" height="26" viewBox="0 0 24 24" className="drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
              <path d="M4 2.5 20 11l-7.2 1.6L9.6 19.6z" fill="#8ccf1d" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cards que ela trouxe: numa coluna à direita, sem cobrir a página */}
      <div className="fixed z-[96] right-4 top-24 bottom-4 hidden md:flex flex-col gap-3 w-[300px] overflow-y-auto pointer-events-none">
        <AnimatePresence>
          {ativo && cartoes.map((c, i) => (
            <div key={`${c.kind}-${i}`} className="pointer-events-auto">
              <CartaoNaTela c={c} estilo={tema === 'light' ? 'vidroClaro' : 'hud'} ordem={i} />
            </div>
          ))}
        </AnimatePresence>
      </div>

      {/* Ilha no topo: o reator e a legenda; os lançamentos para confirmar ficam logo abaixo */}
      <div className="fixed z-[98] left-1/2 -translate-x-1/2 top-3 md:top-4 w-[min(560px,calc(100vw-24px))] flex flex-col gap-2 pointer-events-none">
        <AnimatePresence>
          {ativo && modo !== 'acordando' && (
            <motion.div
              key="ilha"
              role="status"
              aria-live="polite"
              className="vidro-apple vidro-claro pointer-events-auto rounded-full pl-2 pr-2 py-2 flex items-center gap-3"
              // Nasce pequena, como se a luz que subiu se juntasse nela
              initial={{ opacity: 0, scale: 0.4, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.6, y: -12 }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            >
              <Orbe modo={modo} />
              <div className="min-w-0 flex-1 py-0.5">
                <p className="text-[11px] uppercase tracking-[0.12em] text-fg/75 font-semibold">{rotuloDoModo(modo, nomeIA)}</p>
                <p className="text-[13px] text-fg leading-snug line-clamp-2">
                  {legenda || (modo === 'ouvindo' ? 'Pode falar' : '')}
                </p>
              </div>
              <button type="button" onClick={encerrarVoz} aria-label="Desligar o Assistente" className="w-10 h-10 rounded-full flex items-center justify-center text-fg-muted hover:text-fg hover:bg-fg/[0.08] shrink-0">
                <X size={18} />
              </button>
            </motion.div>
          )}
          {!chatAberto && !imersivo && rascunhos.map((r) => (
            <motion.div key={r.id} className="pointer-events-auto" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
              <CartaoRascunho r={r} aoConfirmar={() => confirmar(r.id)} aoDescartar={() => descartar(r.id)} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </>,
    document.body,
  );
}
