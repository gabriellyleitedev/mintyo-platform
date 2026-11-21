import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Bell, TriangleAlert, Sparkles } from 'lucide-react';
import Contagem from '@/site/componentes/Contagem';
import { useContagem } from '@/site/componentes/usarContagem';
import { formatarMoeda } from '@/utils/formatters';
import MarcaTreeyo from '@/site/componentes/MarcaTreeyo';
import { cn } from '@/site/componentes/cn';
import { TELA_PAINEL as T } from '@/site/textos';

const LIMITE_MEI = 81000;
const SUAVE = [0.16, 1, 0.3, 1] as const;

// A Visão Geral do painel no celular (versão compacta da TelaPainel), dentro de um iPhone desenhado
// em HTML.
export default function TelaPainelCelular({ ativo, parado = false, className }: { ativo: boolean; parado?: boolean; className?: string }) {
  const [cartao, setCartao] = useState(0);
  const mostra = ativo || parado;

  useEffect(() => {
    if (!ativo || parado) return;
    const id = window.setInterval(() => setCartao((c) => (c + 1) % T.fila.length), 3400);
    return () => window.clearInterval(id);
  }, [ativo, parado]);

  const saldo = useContagem(T.saldo, ativo, parado);
  const mes = useContagem(T.noMes, ativo, parado);
  const limite = useContagem(T.limiteUsado, ativo, parado, 2);
  const fila = T.fila[cartao];
  const nome = T.usuario.split(' ')[0];

  return (
    <div className={cn('relative aspect-[9/19.5] w-[250px] rounded-[44px] border-[7px] border-[#1b1d1c] bg-[#0b0f0c] shadow-[0_0_0_1px_rgb(255_255_255/0.08),0_40px_80px_-20px_rgb(0_0_0/0.85)]', className)}>
      <div className="absolute inset-0 overflow-hidden rounded-[37px] text-white">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_45%_at_50%_0%,rgb(31_186_17/0.22),transparent_70%)]" />

        {/* barra de status + ilha */}
        <div className="relative flex items-center justify-between px-6 pt-3 text-[11px] font-semibold">
          <span>9:41</span>
          <span aria-hidden className="absolute left-1/2 top-2 h-[22px] w-[78px] -translate-x-1/2 rounded-full bg-black" />
          <span aria-hidden className="h-[9px] w-[18px] rounded-[3px] border border-white/60 p-px"><span className="block h-full w-[75%] rounded-[1px] bg-white" /></span>
        </div>

        <div className="relative px-4 pt-5">
          {/* topo: marca, saudação e sino */}
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[#1fba11]/15 text-[#1fba11]"><MarcaTreeyo className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] text-white/50">Visão Geral</p>
              <p className="truncate text-[13px] font-semibold">Olá, {nome}</p>
            </div>
            <span className="relative grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-white/[0.04]">
              <Bell className="h-3.5 w-3.5 text-white/70" />
              <i className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#1fba11]" />
            </span>
          </div>

          {/* saldo */}
          <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
            <p className="text-[10px] text-white/50">Saldo atual</p>
            <p className="mt-0.5 text-[22px] font-semibold tracking-tight"><Contagem valor={saldo} formato={formatarMoeda} /></p>
            <p className="mt-0.5 text-[10px] text-[#2ad81a]">+ <Contagem valor={mes} formato={formatarMoeda} /> este mês</p>
            <div className="mt-3 flex h-9 items-end gap-[3px]">
              {T.barras.slice(-14).map((b, i) => (
                <motion.span
                  key={i}
                  className={cn('flex-1 origin-bottom rounded-[2px]', b.verde ? 'bg-[#1fba11]' : 'bg-white/15')}
                  style={{ height: `${b.altura * 100}%` }}
                  initial={{ scaleY: parado ? 1 : 0 }}
                  animate={{ scaleY: mostra ? 1 : 0 }}
                  transition={{ duration: 0.7, delay: parado ? 0 : 0.2 + i * 0.03, ease: SUAVE }}
                />
              ))}
            </div>
          </div>

          {/* limite do MEI */}
          <div className="mt-2.5 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
            <div className="flex items-baseline justify-between text-[10px]">
              <span className="text-white/50">Limite do MEI</span>
              <span className="font-semibold text-[#1fba11]"><Contagem valor={limite} formato={(v) => `${Math.round((v / LIMITE_MEI) * 100)}%`} /></span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full origin-left rounded-full bg-[#1fba11]"
                initial={{ scaleX: parado ? T.limiteUsado / LIMITE_MEI : 0 }}
                animate={{ scaleX: mostra ? T.limiteUsado / LIMITE_MEI : 0 }}
                transition={{ duration: 1.6, delay: parado ? 0 : 0.3, ease: SUAVE }}
              />
            </div>
            <p className="mt-1.5 text-[9.5px] text-white/45">de R$ 81 mil no ano</p>
          </div>

          {/* Fila Inteligente: um cartão por vez */}
          <div className="relative mt-2.5 h-[104px]">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={cartao}
                initial={{ opacity: 0, y: 16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.97 }}
                transition={{ duration: 0.5, ease: SUAVE }}
                className="absolute inset-0 rounded-2xl border border-white/10 bg-[#202421] p-3.5"
              >
                <div className="flex items-center gap-2">
                  <span className={cn('grid h-6 w-6 place-items-center rounded-full', fila.cor === 'vermelho' ? 'bg-[#ef4444]/15 text-[#f87171]' : 'bg-[#1fba11]/15 text-[#2ad81a]')}>
                    {fila.cor === 'vermelho' ? <TriangleAlert className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
                  </span>
                  <span className="text-[12px] font-semibold">{fila.titulo}</span>
                </div>
                <p className="mt-1.5 text-[10px] leading-snug text-white/60">{fila.resumo}</p>
                <p className={cn('mt-2 flex items-center gap-1 text-[10.5px] font-medium', fila.cor === 'vermelho' ? 'text-[#f87171]' : 'text-[#2ad81a]')}>
                  {fila.acao} <ArrowRight className="h-3 w-3" />
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* dock de baixo */}
        <div className="absolute inset-x-3 bottom-3 flex items-center justify-around rounded-2xl border border-white/10 bg-white/[0.05] py-2.5 text-[9px] text-white/50">
          <span className="text-[#1fba11]">Início</span><span>Lançar</span><span>Saldo</span><span>Config</span>
        </div>
      </div>
    </div>
  );
}
