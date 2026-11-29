import { motion } from 'framer-motion';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';
import type { JourneyMonth } from '@/api/types';
import { formatarCentavos } from '@/domain/dinheiro';
import { revelarAoRolar } from '@/utils/animations';
import { comSinal, mesCurto, mesExtenso, partesDoValor } from './formato';

export const PERIODOS = [
  { id: 6, rotulo: '6 meses' },
  { id: 12, rotulo: '12 meses' },
  { id: 0, rotulo: 'Tudo' },
] as const;
export type Periodo = (typeof PERIODOS)[number]['id'];

/** Listras largas da barra escolhida, na cor do texto do cartão invertido */
const LISTRAS = {
  backgroundColor: 'color-mix(in srgb, var(--inv-texto) 6%, transparent)',
  backgroundImage: 'repeating-linear-gradient(135deg, color-mix(in srgb, var(--inv-texto) 26%, transparent) 0 6px, transparent 6px 13px)',
};

interface Props {
  meses: JourneyMonth[];
  /** Saldo antes do primeiro mês do período (para dizer quanto cresceu nele) */
  saldoAntes: number;
  escolhido: string;
  aoEscolher: (mes: string) => void;
  className?: string;
}

/**
 * Cartão em destaque do mosaico (preto no tema claro, branco no escuro), como o "Cash" do modelo:
 * quanto o saldo cresceu no período e, embaixo, o saldo de cada mês em degraus. O mês escolhido
 * enche de listras de baixo para cima e o valor dele aparece no canto.
 */
export default function CartaoSaldo({ meses, saldoAntes, escolhido, aoEscolher, className = '' }: Props) {
  const maximo = Math.max(0, ...meses.map((m) => m.endBalance));
  const ultimo = meses[meses.length - 1];
  const mudou = ultimo.endBalance - saldoAntes;
  const mes = meses.find((m) => m.month === escolhido) ?? ultimo;
  const [inteiro, centavos] = partesDoValor(mes.endBalance);
  const muitos = meses.length > 12;

  return (
    <motion.section
      {...revelarAoRolar(0)}
      aria-label="Saldo no período"
      className={`relative overflow-hidden rounded-[22px] p-5 flex flex-col cartao-invertido shadow-[0_16px_40px_-16px_var(--tema-sombra)] ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium opacity-60">Saldo</p>
        <p className="text-right tabular-nums leading-tight">
          <span className="text-[17px] md:text-lg font-semibold">{inteiro.replace('R$', '').trim()}</span>
          <span className="opacity-40 text-sm">{centavos}</span>
          <span className="ml-2 align-middle inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium bg-[color-mix(in_srgb,var(--inv-texto)_8%,transparent)] first-letter:uppercase">
            {mesCurto(mes.month)}
          </span>
        </p>
      </div>

      <p className={`mt-3 text-[28px] xl:text-[32px] leading-none font-semibold tracking-tight tabular-nums ${mudou < 0 ? 'text-red-500' : ''}`}>{comSinal(mudou)}</p>
      <p className="mt-1.5 text-xs opacity-60 inline-flex items-center gap-1">
        {mudou >= 0 ? 'cresceu' : 'caiu'} {meses.length === 1 ? 'neste mês' : `em ${meses.length} meses`}
        {mudou >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
      </p>

      {/* Degraus: um por mês */}
      <div
        className="mt-auto pt-5 h-[118px] grid items-end gap-1.5 md:gap-2"
        style={{ gridTemplateColumns: `repeat(${meses.length}, minmax(0, 1fr))` }}
      >
        {meses.map((m) => {
          const altura = maximo > 0 ? Math.max((Math.max(m.endBalance, 0) / maximo) * 100, 22) : 22;
          const destaque = m.month === mes.month;
          return (
            <button
              key={m.month}
              type="button"
              onClick={() => aoEscolher(m.month)}
              aria-label={`${mesExtenso(m.month)}: saldo de ${formatarCentavos(m.endBalance)}${m.closed ? '' : ' (até hoje)'}`}
              aria-pressed={destaque}
              title={mesExtenso(m.month)}
              className="relative h-full min-w-0 flex items-end group"
            >
              <div
                className={`relative w-full ${muitos ? 'rounded-[8px]' : 'rounded-[12px]'} transition-colors duration-300 ${
                  destaque ? '' : 'bg-[color-mix(in_srgb,var(--inv-texto)_11%,transparent)] group-hover:bg-[color-mix(in_srgb,var(--inv-texto)_17%,transparent)]'
                }`}
                style={{ height: `${altura}%` }}
              >
                <div className="absolute inset-0 rounded-[inherit] overflow-hidden">
                  <motion.div
                    initial={false}
                    animate={{ height: destaque ? '100%' : '0%' }}
                    transition={destaque ? { duration: 0.9, ease: [0.22, 1, 0.36, 1] } : { duration: 0.3, ease: 'easeIn' }}
                    className="absolute inset-x-0 bottom-0"
                    style={LISTRAS}
                  />
                </div>
                {/* Só o mês escolhido ganha o ponto com brilho verde (vermelho se o saldo ficou negativo) */}
                {destaque && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-1/2 -translate-x-1/2 -top-1 w-2.5 h-2.5 rounded-full ring-2 shadow-[0_0_12px_rgba(140,207,29,0.9)] ${m.endBalance < 0 ? 'bg-red-500 ring-red-500/50' : 'bg-[var(--inv-texto)] ring-[#8ccf1d]/60'}`}
                  />
                )}
                {!muitos && (
                  <span className={`absolute inset-x-0 bottom-1.5 text-center text-[10px] transition-opacity ${destaque ? 'opacity-90 font-medium' : 'opacity-45'}`}>
                    {mesCurto(m.month)}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </motion.section>
  );
}
