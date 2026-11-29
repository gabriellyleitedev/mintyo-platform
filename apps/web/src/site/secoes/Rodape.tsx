import { useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { RODAPE as R } from '@/site/textos';
import LogoMintyo from '@/site/componentes/LogoMintyo';

const SUAVE = [0.16, 1, 0.3, 1] as const;

// Rodapé, no fundo claro, com o letreiro da Mintyo no pé.
export default function Rodape() {
  const semMovimento = useReducedMotion();
  const ano = new Date().getFullYear();
  // as letras ficam escondidas abaixo da borda (cortadas), então quem dispara
  // a entrada delas é a folha aparecendo na tela
  const folhaRef = useRef<HTMLDivElement>(null);
  const folhaNaTela = useInView(folhaRef, { once: true, amount: 0.45 });

  return (
    <footer className="px-3 pt-24 md:px-5 md:pt-40">
      <div ref={folhaRef} className="relative overflow-hidden rounded-t-[32px] border border-b-0 border-black/[0.05] bg-[#f3f5f3] px-4 pt-10 md:rounded-t-[48px] md:px-10 md:pt-16">
        {/* cartão */}
        <motion.div
          initial={semMovimento ? false : { opacity: 0, y: 50 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 1, ease: SUAVE }}
          className="relative z-10 mx-auto max-w-5xl rounded-[24px] border border-black/[0.06] bg-white p-7 shadow-[0_30px_60px_-30px_rgb(16_21_18/0.18)] max-[380px]:p-6 md:p-10"
        >
          {/* lado a lado só a partir de 1024px; no iPad em pé, logo em cima e links embaixo */}
          <div className="flex flex-col gap-10 lg:flex-row lg:justify-between">
            <div className="max-w-sm">
              <LogoMintyo fundo="claro" className="text-[26px] text-[#101512]" />
              <p className="mt-5 text-[14px] leading-relaxed text-[#59625c]">{R.descricao}</p>
            </div>
            <nav aria-label="Rodapé" className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 sm:gap-8 sm:whitespace-nowrap lg:gap-14 xl:gap-20">
              {R.colunas.map((coluna) => (
                <div key={coluna.titulo}>
                  <p className="text-[14px] font-medium text-[#101512]">{coluna.titulo}</p>
                  <ul className="mt-4 space-y-2.5">
                    {coluna.links.map((link) => (
                      <li key={link.rotulo}>
                        <a href={link.href} className="text-[14px] text-[#59625c] transition-colors duration-300 hover:text-[#101512]">
                          {link.rotulo}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>

          <div className="mt-12 flex flex-col gap-3 border-t border-black/[0.08] pt-6 text-[13px] text-[#8a938d] sm:flex-row sm:items-center sm:justify-between">
            <p>© {ano} Mintyo. Todos os direitos reservados.</p>
          </div>
        </motion.div>

        {/* letreiro gigante no pé da folha, cortado pelo chão da página. As letras sobem e, por último,
            a folhinha da logo cai e pousa no pingo do "i". */}
        <div aria-hidden className="pointer-events-none -mt-6 flex select-none justify-center text-[27vw] font-extrabold leading-[0.9] tracking-[-0.06em] md:-mt-16 md:text-[22vw]" style={{ fontFamily: "'Sora', 'Inter', sans-serif" }}>
          {R.letreiro.split('').map((letra, i) => (
            <motion.span
              key={i}
              className="relative -mx-[0.14em] block translate-y-[18%] bg-[linear-gradient(180deg,rgb(16_21_18/0.09)_15%,rgb(16_21_18/0)_75%)] bg-clip-text px-[0.14em] text-transparent"
              initial={semMovimento ? false : { y: '105%' }}
              animate={folhaNaTela || semMovimento ? { y: '18%' } : undefined}
              transition={{ duration: 1.2, delay: 0.15 + i * 0.08, ease: SUAVE }}
            >
              {letra === 'i' ? 'ı' : letra}
              {letra === 'i' && (
                <motion.svg
                  viewBox="0 0 40 40"
                  className="absolute left-1/2 top-[-0.02em] h-[0.4em] w-[0.4em] -translate-x-[30%]"
                  initial={semMovimento ? false : { opacity: 0, y: '-1.2em', rotate: -40 }}
                  animate={folhaNaTela || semMovimento ? { opacity: 1, y: 0, rotate: 0 } : undefined}
                  transition={{ duration: 1.1, delay: 1.1, ease: SUAVE }}
                >
                  <path d="M4 36 C 4 16, 16 4, 36 4 C 36 24, 24 36, 4 36 Z" fill="#8ccf1d" />
                </motion.svg>
              )}
            </motion.span>
          ))}
        </div>
      </div>
    </footer>
  );
}
