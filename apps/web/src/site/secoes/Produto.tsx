import { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { Hand, MessageCircle, MousePointerClick } from 'lucide-react';
import { PRODUTO } from '@/site/textos';
import TituloSecao, { Destaque } from '@/site/componentes/TituloSecao';
import { useFundoCoberto } from '@/site/componentes/fundoCoberto';
import CenaAssistente from '@/site/componentes/CenaAssistente';

// Tamanhos em que a cena foi desenhada (é escalada para caber). Abaixo de 900 px, a versão em pé
const CENA = { larga: { largura: 1200, altura: 640 }, compacta: { largura: 600, altura: 820 } };
const LIMITE_COMPACTA = 900;

const SUAVE = [0.16, 1, 0.3, 1] as const;
const ICONES = [MessageCircle, MousePointerClick, Hand];

// Seção "Produto": a assistente da Mintyo em estilo HUD, conversando e mostrando os números, em ciclo.
export default function Produto() {
  const ref = useRef<HTMLDivElement>(null);
  const parado = !!useReducedMotion();
  const coberto = useFundoCoberto();
  const naTela = useInView(ref, { amount: 0.35 }) && !coberto;
  const viuUmaVez = useInView(ref, { amount: 0.4, once: true });

  // rolagem: 0 quando o palco aparece embaixo, 1 quando chega ao meio da tela
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start end', 'center center'] });
  const inclinacao = useTransform(p, [0, 1], [16, 0]);
  const escala = useTransform(p, [0, 1], [0.94, 1]);
  const sobe = useTransform(p, [0, 1], [80, 0]);

  // a cena é desenhada em tamanho fixo e escalada para caber na moldura
  const molduraRef = useRef<HTMLDivElement>(null);
  const [{ fator, compacta }, setMedida] = useState({ fator: 0, compacta: false });
  const tamanho = compacta ? CENA.compacta : CENA.larga;
  useEffect(() => {
    const moldura = molduraRef.current;
    if (!moldura) return;
    const medir = () => {
      const largura = moldura.clientWidth;
      const ehCompacta = largura < LIMITE_COMPACTA;
      setMedida({ fator: largura / (ehCompacta ? CENA.compacta.largura : CENA.larga.largura), compacta: ehCompacta });
    };
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(moldura);
    return () => obs.disconnect();
  }, []);

  return (
    <section id="produto" className="relative isolate overflow-hidden pb-24 pt-24 md:pb-32 md:pt-44">
      <TituloSecao etiqueta={PRODUTO.etiqueta} subtitulo={PRODUTO.subtitulo} className="px-6">
        {PRODUTO.titulo} <Destaque>{PRODUTO.tituloDestaque}</Destaque>
      </TituloSecao>

      <div ref={ref} className="relative mx-auto mt-16 max-w-6xl px-4 md:mt-24 md:px-6" style={{ perspective: 1600 }}>
        {/* luz verde suave atrás do topo da tela */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[70%] -translate-y-[38%] bg-[radial-gradient(50%_55%_at_50%_55%,rgb(140_207_29/0.22),transparent_75%)]"
        />

        <motion.div
          style={parado ? undefined : { y: sobe, rotateX: inclinacao, scale: escala, transformOrigin: '50% 0%' }}
          className="relative mx-auto w-full md:w-[92%]"
        >
          {/* sem moldura de tela: a assistente aparece solta no fundo da página */}
          <div>
            <div
              ref={molduraRef}
              role="img"
              aria-label="A assistente da Mintyo ouve o pedido, responde em voz alta e mostra o saldo previsto, o dia mais apertado e a próxima conta"
              className="relative"
              style={{ height: tamanho.altura * fator }}
            >
              {fator > 0 && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute left-0 top-0 origin-top-left"
                  style={{ width: tamanho.largura, height: tamanho.altura, transform: `scale(${fator})` }}
                >
                  <CenaAssistente ativo={naTela} parado={parado} compacta={compacta} />
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* o que ela faz, em três frases */}
        <ul className="mx-auto mt-10 grid max-w-5xl gap-4 md:mt-14 md:grid-cols-3">
          {PRODUTO.destaques.map((d, i) => {
            const Icone = ICONES[i];
            return (
              <motion.li
                key={d.titulo}
                initial={parado ? false : { opacity: 0, y: 16 }}
                animate={viuUmaVez || parado ? { opacity: 1, y: 0 } : undefined}
                transition={{ duration: 0.7, delay: 0.3 + i * 0.15, ease: SUAVE }}
                className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-[#8ccf1d]/15 text-[#a3e635]">
                  <Icone className="h-[18px] w-[18px]" />
                </span>
                <span>
                  <span className="block text-[14px] font-semibold text-white">{d.titulo}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-white/60">{d.texto}</span>
                </span>
              </motion.li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
