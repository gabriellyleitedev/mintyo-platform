import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import MarcaMintyo from '@/site/componentes/MarcaMintyo';
import { aoLiberarSom, tocarPlim } from '@/site/componentes/somNotificacao';
import { ABERTURA } from '@/site/textos';

const INTERVALO = 3600;
const INTERVALO_RAJADA = 1000;
const COM_SOM = 3;
const SUAVE = [0.16, 1, 0.3, 1] as const;

export default function Notificacoes() {
  const ref = useRef<HTMLDivElement>(null);
  const naTela = useInView(ref, { amount: 0.5 });
  const semMovimento = useReducedMotion();
  const [atual, setAtual] = useState(0);

  const [liberou, setLiberou] = useState(false);
  useEffect(() => aoLiberarSom(() => setLiberou(true)), []);
  const rajadaFeita = useRef(false);

  useEffect(() => {
    if (semMovimento || !naTela) return;
    const timers: number[] = [];
    let intervalo: number | undefined;
    const devagar = () => { intervalo = window.setInterval(() => setAtual((n) => n + 1), INTERVALO); };
    if (liberou && !rajadaFeita.current) {
      rajadaFeita.current = true;
      for (let i = 0; i < COM_SOM; i++) {
        timers.push(window.setTimeout(() => { setAtual((n) => n + 1); tocarPlim(); }, 150 + i * INTERVALO_RAJADA));
      }
      timers.push(window.setTimeout(devagar, COM_SOM * INTERVALO_RAJADA));
    } else {
      devagar();
    }
    return () => { timers.forEach(clearTimeout); clearInterval(intervalo); };
  }, [semMovimento, naTela, liberou]);

  const item = ABERTURA.notificacoes[atual % ABERTURA.notificacoes.length];

  return (
    <div ref={ref} aria-hidden className="relative h-[60px] w-full md:h-[84px]">
      <AnimatePresence initial={false}>
        <motion.div
          key={atual}
          className="absolute inset-x-0 top-0 flex items-center gap-2.5 rounded-2xl border border-white/15 bg-[#0b100c]/65 px-3 py-2 text-left shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_20px_40px_-12px_rgb(0_0_0/0.7)] backdrop-blur-xl md:gap-4 md:p-4"
          initial={{ opacity: 0, y: -24, scale: 1.04 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 36, scale: 0.88 }}
          transition={{ duration: 0.7, ease: SUAVE }}
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-white/10 bg-black text-[#8ccf1d] md:h-11 md:w-11">
            <MarcaMintyo className="h-5 w-5 md:h-6 md:w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center justify-between gap-2 text-[12px] font-medium text-white md:text-[15px]">
              <span className="overflow-hidden text-ellipsis whitespace-nowrap">{item.titulo}</span>
              <span className="shrink-0 text-[11px] font-normal text-white/45">{item.quando}</span>
            </p>
            <p className="overflow-hidden text-ellipsis whitespace-nowrap text-[11px] text-white/65 md:text-[13px]">{item.texto}</p>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
