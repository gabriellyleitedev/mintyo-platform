import { useEffect, useRef, useState, type ReactNode } from "react";
import type { NavigateFunction } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowDownLeft, ArrowUpRight, Bell, Search, Sparkles, TrendingUp, X, type LucideIcon } from "lucide-react";
import { usePessoal } from "@/api/negocio";
import { useAssistente } from "@/features/assistente/AssistenteContext";
import { NAV_ITEMS, nomeDaTela, ROUTES } from "@/constants/navigation";
import { dataLocalISO } from "@/domain/datas";
import { formatarCentavos } from "@/domain/dinheiro";
import {
  buscar, casa, indexarLancamentos, normalizar, palavrasDoTermo, proximosCompromissos,
  type ItemBuscavel,
} from "@/domain/busca";
import type { Lancamento, TipoLancamento } from "@/types/lancamento";

interface BuscaInteligenteProps {
  isOpen: boolean;
  onClose: () => void;
  navigate: NavigateFunction;
  lancamentos: readonly Lancamento[];
}

export default function BuscaInteligente({ isOpen, ...props }: BuscaInteligenteProps) {
  return <AnimatePresence>{isOpen && <PainelBusca {...props} />}</AnimatePresence>;
}

interface Linha {
  chave: string;
  icone: LucideIcon;
  titulo: string;
  detalhe?: string;
  direita?: ReactNode;
  tom?: "neutro" | "marca";
  aoEscolher: () => void;
}

interface Grupo {
  titulo: string;
  linhas: Linha[];
}

const MAX_RESULTADOS = 6;

const ICONE_TIPO: Record<TipoLancamento, LucideIcon> = {
  Entrada: ArrowDownLeft,
  Saída: ArrowUpRight,
  Investimento: TrendingUp,
};

function dataCurta(iso: string, anoAtual: string) {
  const [ano, mes, dia] = iso.split("-");
  return ano === anoAtual ? `${dia}/${mes}` : `${dia}/${mes}/${ano}`;
}

function PainelBusca({ onClose, navigate, lancamentos }: Omit<BuscaInteligenteProps, "isOpen">) {
  const pessoal = usePessoal();
  const { abrirChat } = useAssistente();
  const [termo, setTermo] = useState("");
  const [ativo, setAtivo] = useState(0);
  const listaRef = useRef<HTMLDivElement>(null);
  const hoje = dataLocalISO();
  const anoAtual = hoje.slice(0, 4);

  const indice = indexarLancamentos(lancamentos, hoje);

  const palavras = palavrasDoTermo(termo);
  const temTermo = palavras.length > 0;
  const achados = buscar(indice, termo);
  const emAberto = proximosCompromissos(indice).slice(0, 3);

  const fechar = onClose;
  const ir = (href: string) => { void navigate(href); fechar(); };
  const abrirItem = (item: ItemBuscavel) => ir(`${ROUTES.lancamento}?busca=${encodeURIComponent(item.titulo)}`);

  const linhaDoItem = (item: ItemBuscavel): Linha => {
    const entrada = item.tipo === "Entrada";
    return {
      chave: item.id,
      icone: item.grupo === "lembrete" ? Bell : ICONE_TIPO[item.tipo ?? "Saída"],
      titulo: item.titulo,
      detalhe: [item.contato, dataCurta(item.data, anoAtual)].filter(Boolean).join(' · '),
      tom: entrada ? "marca" : "neutro",
      direita: item.valor !== undefined ? (
        <span className={`text-sm tabular-nums ${entrada ? "text-marca" : "text-fg"}`}>
          {entrada ? "+" : "−"}{formatarCentavos(item.valor)}
        </span>
      ) : undefined,
      aoEscolher: () => abrirItem(item),
    };
  };

  const telas = NAV_ITEMS.map((n): Linha => ({
    chave: `t-${n.href}`, icone: n.icon, titulo: nomeDaTela(n.name, pessoal), aoEscolher: () => ir(n.href),
  }));

  const grupos = ((): Grupo[] => {
    if (!temTermo) return emAberto.length ? [{ titulo: "Em aberto", linhas: emAberto.map(linhaDoItem) }] : [];
    const linhas = [...telas.filter((t) => casa(normalizar(t.titulo), palavras)), ...achados.slice(0, MAX_RESULTADOS).map(linhaDoItem)];
    return linhas.length ? [{ titulo: "Resultados", linhas }] : [];
  })();

  const todas = grupos.flatMap((g) => g.linhas);
  const indiceAtivo = Math.min(ativo, Math.max(0, todas.length - 1));

  const [chaveLista, setChaveLista] = useState(termo);
  if (chaveLista !== termo) {
    setChaveLista(termo);
    setAtivo(0);
  }

  useEffect(() => {
    listaRef.current?.querySelector(`[data-indice="${indiceAtivo}"]`)?.scrollIntoView({ block: "nearest" });
  }, [indiceAtivo]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fechar]);

  const perguntar = () => { fechar(); abrirChat(termo.trim()); };

  const aoTeclar = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setAtivo((indiceAtivo + 1) % Math.max(1, todas.length)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAtivo((indiceAtivo - 1 + todas.length) % Math.max(1, todas.length)); }
    else if (e.key === "Enter") { e.preventDefault(); if (todas[indiceAtivo]) todas[indiceAtivo].aoEscolher(); else if (temTermo) perguntar(); }
  };

  return (
    <div className="fixed inset-0 z-[9999]">
      <motion.div
        aria-hidden="true"
        onClick={fechar}
        className="absolute inset-0 bg-black/20 backdrop-blur-md backdrop-saturate-150"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      />

      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Buscar na Mintyo"
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 420, damping: 34 }}
        className="vidro-forte absolute inset-x-3 top-[calc(env(safe-area-inset-top)+12px)] flex max-h-[min(78dvh,640px)] flex-col overflow-hidden rounded-[30px]
          md:inset-x-auto md:top-[12vh] md:left-1/2 md:-translate-x-1/2 md:w-[min(640px,calc(100vw-48px))] md:max-h-[72vh]"
      >
        <div className="flex items-center gap-3 px-4 md:px-5 h-14 shrink-0">
          <Search size={18} strokeWidth={1.75} className="text-fg-muted shrink-0" />
          <input
            autoFocus
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            onKeyDown={aoTeclar}
            placeholder="Buscar"
            aria-label="Buscar"
            enterKeyHint="search"
            className="flex-1 min-w-0 bg-transparent outline-none text-[15px] text-fg placeholder:text-fg-subtle"
          />
          {termo && (
            <button
              type="button"
              onClick={() => setTermo("")}
              aria-label="Limpar busca"
              className="w-7 h-7 rounded-full flex items-center justify-center text-fg-subtle hover:text-fg hover:bg-fg/[0.06] transition cursor-pointer"
            >
              <X size={15} />
            </button>
          )}
          <button
            type="button"
            onClick={fechar}
            className="md:hidden text-sm text-fg-muted hover:text-fg pl-1 cursor-pointer"
          >
            Cancelar
          </button>
          <kbd className="hidden md:inline-flex items-center h-6 px-1.5 rounded-md border border-line text-[11px] text-fg-subtle font-sans">Esc</kbd>
        </div>

        {(todas.length > 0 || temTermo) && (
          <div ref={listaRef} className="min-h-0 overflow-y-auto overscroll-contain border-t border-line p-2">
            {grupos.map((grupo) => (
              <ul key={grupo.titulo} aria-label={grupo.titulo}>
                {!temTermo && <li aria-hidden="true" className="px-3 pb-1 pt-1.5 text-[11px] text-fg-subtle">{grupo.titulo}</li>}
                {grupo.linhas.map((linha, i) => {
                  const Icone = linha.icone;
                  return (
                    <li key={linha.chave}>
                      <button
                        type="button"
                        data-indice={i}
                        onClick={linha.aoEscolher}
                        onMouseMove={() => { if (i !== indiceAtivo) setAtivo(i); }}
                        className={`flex h-12 w-full cursor-pointer items-center gap-3 rounded-2xl px-3 text-left active:bg-fg/[0.08] ${i === indiceAtivo ? "md:bg-fg/[0.06]" : ""}`}
                      >
                        <Icone size={16} strokeWidth={1.75} className={`shrink-0 ${linha.tom === "marca" ? "text-marca" : "text-fg-subtle"}`} />
                        <span className="min-w-0 flex-1 truncate text-sm text-fg">
                          <Destaque texto={linha.titulo} palavras={palavras} />
                          {linha.detalhe && <span className="ml-2 text-[11px] text-fg-subtle">{linha.detalhe}</span>}
                        </span>
                        {linha.direita}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ))}
            {temTermo && (
              <button type="button" onClick={perguntar} className="flex h-12 w-full cursor-pointer items-center gap-3 rounded-2xl px-3 text-left text-sm text-marca hover:bg-fg/[0.06]">
                <Sparkles size={16} className="shrink-0" /> Perguntar à Mintyo
              </button>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
}

function Destaque({ texto, palavras }: { texto: string; palavras: readonly string[] }) {
  if (palavras.length === 0) return <>{texto}</>;
  const base = Array.from(texto).map((c) => normalizar(c) || c).join("");
  if (base.length !== texto.length) return <>{texto}</>;
  const marcado = new Array<boolean>(texto.length).fill(false);
  for (const p of palavras) {
    let i = base.indexOf(p);
    while (i !== -1) {
      for (let k = i; k < i + p.length; k++) marcado[k] = true;
      i = base.indexOf(p, i + p.length);
    }
  }
  const partes: { t: string; m: boolean }[] = [];
  Array.from(texto).forEach((c, i) => {
    const ultima = partes[partes.length - 1];
    if (ultima && ultima.m === marcado[i]) ultima.t += c;
    else partes.push({ t: c, m: marcado[i] });
  });
  return <>{partes.map((p, i) => (p.m ? <mark key={i} className="bg-transparent text-fg font-semibold underline decoration-brand/70 decoration-2 underline-offset-[3px]">{p.t}</mark> : <span key={i}>{p.t}</span>))}</>;
}
