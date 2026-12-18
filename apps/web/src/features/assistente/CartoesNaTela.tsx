import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, X } from 'lucide-react';
import type { CartaoTela } from '@/api/assistente';
import { usePessoal } from '@/api/negocio';
import { formatarCentavos } from '@/domain/dinheiro';
import { mesExtenso } from '@/features/saldo/formato';
import { formatarDataCurta } from '@/utils/formatters';

type Estilo = 'hud' | 'vidroClaro' | 'painel';

const ESTILO: Record<Estilo, { caixa: string; rotulo: string; fraco: string; trilho: string }> = {
  hud: {
    caixa: 'border border-white/15 bg-white/[0.05] backdrop-blur-xl shadow-[inset_0_1.5px_0_rgb(255_255_255/0.22),0_20px_50px_rgb(0_0_0/0.4)] text-white',
    rotulo: 'text-[#b5ec4a]/80',
    fraco: 'text-white/55',
    trilho: 'bg-white/10',
  },
  vidroClaro: {
    caixa: 'border border-white/80 bg-white/60 backdrop-blur-xl shadow-[inset_0_1.5px_0_rgb(255_255_255/0.9),0_20px_50px_rgb(0_0_0/0.1)] text-fg',
    rotulo: 'text-marca',
    fraco: 'text-fg-muted',
    trilho: 'bg-fg/[0.08]',
  },
  painel: {
    caixa: 'bg-card border border-line text-fg',
    rotulo: 'text-marca',
    fraco: 'text-fg-muted',
    trilho: 'bg-fg/[0.08]',
  },
};

const TOM = { bad: 'bg-red-400', warn: 'bg-yellow-400', good: 'bg-[#8ccf1d]' } as const;
const porcentagem = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const mes = (m: string) => mesExtenso(m).split(' ')[0];
const sinal = (v: number) => `${v >= 0 ? '+' : '−'}${formatarCentavos(Math.abs(v))}`;

function Linha({ pontos, cor }: { pontos: number[]; cor: string }) {
  const min = Math.min(...pontos);
  const max = Math.max(...pontos);
  const faixa = max - min || 1;
  const d = pontos.map((v, i) => `${(i / (pontos.length - 1)) * 100},${36 - ((v - min) / faixa) * 32}`).join(' ');
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="w-full h-10 mt-2" aria-hidden="true">
      <polyline points={d} fill="none" stroke={cor} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function Conteudo({ c, e }: { c: CartaoTela; e: (typeof ESTILO)[Estilo] }) {
  const pessoal = usePessoal();
  const rotulo = (texto: string) => <p className={`text-[11px] font-semibold uppercase tracking-[0.1em] ${e.rotulo}`}>{texto}</p>;
  const valor = (texto: string, vermelho = false) => (
    <p className={`mt-1 text-[22px] leading-tight font-semibold tabular-nums truncate ${vermelho ? 'text-red-400' : ''}`}>{texto}</p>
  );

  switch (c.kind) {
    case 'balance':
      return (
        <>
          {rotulo('Saldo hoje')}
          {valor(formatarCentavos(c.balance), c.balance < 0)}
          <p className={`mt-1 text-xs ${c.monthChange >= 0 ? 'text-[#8ccf1d]' : 'text-red-400'}`}>{sinal(c.monthChange)} este mês</p>
        </>
      );
    case 'month_result':
      return (
        <>
          {rotulo(pessoal ? `Evolução de ${mes(c.month)}` : `${c.result >= 0 ? 'Lucro' : 'Prejuízo'} de ${mes(c.month)}`)}
          {valor(formatarCentavos(c.result), c.result < 0)}
          <p className={`mt-1 text-xs ${e.fraco}`}>
            Entrou {formatarCentavos(c.income)} · saiu {formatarCentavos(c.expenses)}
            {c.marginPercent !== null && ` · margem ${porcentagem.format(c.marginPercent)}%`}
          </p>
        </>
      );
    case 'top_expenses': {
      const maior = c.categories[0]?.amount || 1;
      return (
        <>
          {rotulo(`Para onde foi · ${mes(c.month)}`)}
          {c.categories.length === 0 && <p className={`mt-2 text-sm ${e.fraco}`}>Nenhuma despesa paga no mês</p>}
          <ul className="mt-2 flex flex-col gap-2">
            {c.categories.map((l) => (
              <li key={l.category} className="text-xs">
                <div className="flex justify-between gap-3">
                  <span className="truncate">{l.category}</span>
                  <span className="tabular-nums shrink-0">{formatarCentavos(l.amount)}</span>
                </div>
                <div className={`mt-1 h-1.5 rounded-full ${e.trilho}`}>
                  <div className="h-full rounded-full bg-[#8ccf1d]" style={{ width: `${(l.amount / maior) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </>
      );
    }
    case 'cash_forecast':
      return (
        <>
          {rotulo('Caixa · próximos 30 dias')}
          {valor(formatarCentavos(c.endBalance), c.endBalance < 0)}
          <Linha pontos={c.series.map((p) => p.balance)} cor={c.lowest.balance < 0 ? '#f87171' : '#8ccf1d'} />
          <p className={`mt-1 text-xs ${c.lowest.balance < 0 ? 'text-red-400' : e.fraco}`}>
            Mais baixo: {formatarCentavos(c.lowest.balance)} em {formatarDataCurta(c.lowest.date)}
          </p>
        </>
      );
    case 'pending':
      return (
        <>
          {rotulo('Contas')}
          {c.overdue.count > 0
            ? valor(`${formatarCentavos(c.overdue.total)} atrasado`, true)
            : valor(c.next7Days.count > 0 ? `${c.next7Days.count} na semana` : 'Tudo em dia')}
          <ul className="mt-2 flex flex-col gap-1">
            {c.items.map((i) => (
              <li key={`${i.category}-${i.date}-${i.amount}`} className="flex justify-between gap-3 text-xs">
                <span className="truncate">{i.category} <span className={e.fraco}>· {formatarDataCurta(i.date)}</span></span>
                <span className={`tabular-nums shrink-0 ${i.type === 'INCOME' ? 'text-[#8ccf1d]' : ''}`}>{formatarCentavos(i.amount)}</span>
              </li>
            ))}
          </ul>
        </>
      );
    case 'suggestions':
      return (
        <>
          {rotulo('O que eu faria')}
          {c.items.length === 0 && <p className={`mt-2 text-sm ${e.fraco}`}>Nada fora do normal agora</p>}
          <ul className="mt-2 flex flex-col gap-2.5">
            {c.items.map((s) => (
              <li key={s.title} className="flex gap-2.5">
                <span className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${TOM[s.tone]}`} />
                <div className="min-w-0">
                  <p className="text-sm font-medium leading-snug">{s.title}</p>
                  <p className={`text-xs leading-snug ${e.fraco}`}>{s.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </>
      );
    case 'links':
      return (
        <>
          {rotulo('Onde olhar')}
          <ul className="mt-2 flex flex-col gap-1">
            {c.links.map((l) => (
              <li key={l.url}>
                <a href={l.url} target="_blank" rel="noopener noreferrer" className="flex items-start gap-2.5 rounded-xl -mx-1.5 px-1.5 py-1.5 transition hover:bg-fg/[0.06]">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium leading-snug">{l.title}</p>
                    <p className={`text-xs break-all ${e.fraco}`}>{l.url}</p>
                  </div>
                  <ExternalLink size={14} className={`mt-1 shrink-0 ${e.fraco}`} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </>
      );
  }
}

function LinksNoCentro({ links }: { links: { title: string; url: string; host: string }[] }) {
  const [aberto, setAberto] = useState(true);

  useEffect(() => {
    if (!aberto) return;
    const esc = (ev: KeyboardEvent) => ev.key === 'Escape' && setAberto(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [aberto]);

  return createPortal(
    <AnimatePresence>
      {aberto && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4 pointer-events-auto">
          <motion.div className="absolute inset-0 bg-black/55 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setAberto(false)} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Onde olhar"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            className="relative w-full max-w-[640px] max-h-[86dvh] overflow-y-auto rounded-[32px] vidro-apple vidro-pingado p-5 md:p-6 text-fg"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-marca">Onde olhar</p>
              <button type="button" onClick={() => setAberto(false)} aria-label="Fechar" className="w-9 h-9 rounded-full flex items-center justify-center text-fg-muted hover:bg-fg/10 transition cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <ul className="mt-3 flex flex-col gap-0.5">
              {links.map((l) => (
                <li key={l.url}>
                  <a href={l.url} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 rounded-2xl px-3 py-3 transition hover:bg-fg/[0.07]">
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-medium leading-snug">{l.title}</p>
                      <p className="mt-0.5 text-xs text-fg-muted break-all">{l.url}</p>
                    </div>
                    <ExternalLink size={16} className="mt-0.5 shrink-0 text-fg-muted" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function CartaoNaTela({ c, estilo, ordem = 0 }: { c: CartaoTela; estilo: Estilo; ordem?: number }) {
  const e = ESTILO[estilo];
  if (c.kind === 'links' && estilo !== 'painel') return <LinksNoCentro links={c.links} />;
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 220, damping: 24, delay: ordem * 0.12 }}
      className={`rounded-2xl px-4 py-3.5 min-w-0 ${e.caixa}`}
    >
      <Conteudo c={c} e={e} />
    </motion.div>
  );
}
