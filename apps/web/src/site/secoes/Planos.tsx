import { useRef, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { Check, Minus } from 'lucide-react';
import { PLANOS as P } from '@/site/textos';
import { linkDoPlano } from '@/site/planos';
import { Etiqueta } from '@/site/componentes/TituloSecao';
import { cascata, sobe } from '@/site/componentes/animacoes';
import MarcaMintyo from '@/site/componentes/MarcaMintyo';
import { cn } from '@/site/componentes/cn';
import { useCelular } from '@/utils/useCelular';

const SUAVE = [0.16, 1, 0.3, 1] as const;
// atraso até o vidro e as outras colunas saírem de trás da aba da Mintyo
const DEPOIS = 0.55;

// Seção "Planos": a Mintyo comparada com as alternativas e o plano (um só, sob medida).
export default function Planos() {
  const semMovimento = useReducedMotion();
  const celular = useCelular();
  const [planilha, assinatura, treeyo] = celular ? P.colunasCurtas : P.colunas;
  // ordem na tabela: Mintyo primeiro (destacada), depois as outras
  const ordem = [2, 1, 0] as const;
  const nomes = [treeyo, assinatura, planilha];
  const linhas = P.linhas.length;
  // a tabela abre em dois tempos: primeiro a aba da Mintyo, depois o resto
  // sai de trás dela
  const tabelaRef = useRef<HTMLDivElement>(null);
  const abriu = useInView(tabelaRef, { once: true, amount: 0.4 });
  const parado = !!semMovimento;
  const aberto = abriu || parado;

  return (
    <section id="planos" className="relative isolate overflow-hidden px-4 pb-28 pt-52 sm:px-6 md:pb-40 md:pt-72">
      {/* brilho verde bem suave atrás da tabela e dos planos */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[70%] bg-[radial-gradient(55%_50%_at_50%_60%,rgb(140_207_29/0.10),transparent_70%)]" />

      <motion.div
        variants={cascata}
        initial="oculto"
        whileInView="visivel"
        viewport={{ once: true, amount: 0.5 }}
        className="mx-auto max-w-3xl text-center"
      >
        <motion.div variants={sobe}><Etiqueta claro>{P.etiqueta}</Etiqueta></motion.div>
        <motion.h2 variants={sobe} className="mt-7 text-[34px] font-medium leading-[1.1] tracking-[-0.03em] text-[#101512] md:text-[52px]">
          <span className="block text-balance">{P.titulo}</span>
          <span className="block text-balance">{P.tituloSegundaLinha}</span>
        </motion.h2>
        <motion.p variants={sobe} className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-[#59625c]">{P.subtitulo}</motion.p>
      </motion.div>

      {/* no celular, a tabela vira três cartões empilhados (não cabe em 4 colunas) */}
      {celular && <ComparacaoVertical parado={parado} />}

      {/* tabela: rótulos | Mintyo (destacada) | assinatura | planilha (tablet e computador) */}
      {!celular && (
      <div ref={tabelaRef} className="-mx-1 mt-14 md:mx-auto md:mt-20 md:max-w-4xl">
        <div
          className={cn(
            'relative grid',
            celular ? 'grid-cols-[1fr_64px_46px_54px] text-[13.5px]' : 'grid-cols-[1.7fr_1fr_1fr_1fr] text-[15px]'
          )}
          style={{ gridTemplateRows: celular ? `48px repeat(${linhas}, 60px) 20px` : `56px repeat(${linhas}, 52px) 24px` }}
        >
          {/* vidro atrás das linhas (largura toda) */}
          <motion.div
            aria-hidden
            className="z-0 rounded-[24px] border border-black/[0.06] bg-[#f3f5f3]"
            style={{ gridColumn: '1 / 5', gridRow: `2 / ${linhas + 2}` }}
            initial={parado ? false : celular ? { opacity: 0, y: 40 } : { clipPath: 'inset(0% 43% 0% 36% round 24px)' }}
            animate={aberto ? (celular ? { opacity: 1, y: 0 } : { clipPath: 'inset(0% 0% 0% 0% round 24px)' }) : undefined}
            transition={{ duration: 1.1, delay: DEPOIS, ease: SUAVE }}
          />
          {/* luz atrás da coluna da Mintyo (o vidro precisa de algo atrás para aparecer) */}
          <motion.div
            aria-hidden
            className="pointer-events-none z-[5] -mx-10 -my-6 rounded-full bg-[radial-gradient(closest-side,rgb(140_207_29/0.85),rgb(181_236_74/0.35)_60%,transparent)]"
            style={{ gridColumn: '2', gridRow: `1 / ${linhas + 3}` }}
            initial={parado ? false : { opacity: 0 }}
            animate={aberto ? { opacity: 1 } : undefined}
            transition={{ duration: 0.8, ease: SUAVE }}
          />
          {/* coluna da Mintyo: cartão de vidro que passa por cima */}
          <motion.div
            aria-hidden
            className="vidro-plano z-10 mx-1 rounded-[20px] border border-white/15 md:mx-2 md:rounded-[22px]"
            style={{ gridColumn: '2', gridRow: `1 / ${linhas + 3}` }}
            initial={parado ? false : { opacity: 0, y: 40 }}
            animate={aberto ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 0.8, ease: SUAVE }}
          />

          {/* cabeçalho */}
          <Sai de={1} aberto={aberto} parado={parado} sobe={celular} className="z-20 self-end pb-3 pl-3.5 text-[12px] text-[#8a938d] md:pl-6 md:text-[13px]" style={{ gridColumn: 1, gridRow: 1 }}>O que você recebe</Sai>
          {nomes.map((nome, c) => (
            <Sai
              key={nome}
              de={c === 0 ? 0 : -c}
              aberto={aberto}
              parado={parado}
              sobe={celular}
              className={cn('z-20 flex items-center justify-center gap-2 text-center', c === 0 ? 'font-semibold text-white' : 'self-end pb-3 text-[12px] text-[#8a938d] md:text-[13px]')}
              style={{ gridColumn: c + 2, gridRow: 1 }}
            >
              {c === 0 && <MarcaMintyo className="hidden h-5 w-5 text-[#8ccf1d] md:block" />}
              {nome}
            </Sai>
          ))}

          {/* linhas */}
          {P.linhas.map((linha, l) => (
            <div key={linha.nome} className="contents">
              <Sai
                de={1}
                aberto={aberto}
                parado={parado}
                sobe={celular}
                atraso={l * 0.04}
                className={cn('z-20 flex items-center pl-3.5 pr-2 leading-snug text-[#101512]/85 md:pl-6 md:pr-0', l < linhas - 1 && 'border-b border-black/[0.06]')}
                style={{ gridColumn: 1, gridRow: l + 2 }}
              >
                {linha.nome}
              </Sai>
              {ordem.map((indice, c) => {
                const valor = linha.valores[indice];
                const destaque = c === 0;
                return (
                  <Sai
                    key={c}
                    de={destaque ? 0 : -c}
                    aberto={aberto}
                    parado={parado}
                    sobe={celular}
                    atraso={l * 0.04}
                    className={cn(
                      'z-20 flex items-center justify-center text-center leading-tight',
                      destaque ? 'text-white' : 'text-[#59625c]',
                      !destaque && l < linhas - 1 && 'border-b border-black/[0.06]'
                    )}
                    style={{ gridColumn: c + 2, gridRow: l + 2 }}
                  >
                    {valor && <Check className={cn('h-4 w-4', destaque ? 'text-[#a3e635]' : 'text-[#101512]/70')} strokeWidth={2.4} />}
                    {!valor && <Minus className="h-4 w-4 text-black/20" />}
                  </Sai>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      )}

      {/* o plano, em vidro fumê sobre manchas de luz (sem nada atrás, o vidro não aparece) */}
      <div className="relative mx-auto mt-14 max-w-4xl">
      <div aria-hidden className="pointer-events-none absolute -inset-x-16 -inset-y-10 -z-10">
        <div className="absolute left-[2%] top-[8%] h-[70%] w-[40%] rounded-full bg-[radial-gradient(closest-side,rgb(140_207_29/0.9),transparent)]" />
        <div className="absolute left-[34%] top-[30%] h-[75%] w-[38%] rounded-full bg-[radial-gradient(closest-side,rgb(181_236_74/0.85),transparent)]" />
        <div className="absolute right-[0%] top-[0%] h-[70%] w-[38%] rounded-full bg-[radial-gradient(closest-side,rgb(140_207_29/0.8),transparent)]" />
      </div>
      <div className={cn('grid gap-4', P.itens.length === 1 ? 'mx-auto max-w-lg' : 'lg:grid-cols-3')}>
        {P.itens.map((plano, i) => (
          <motion.div
            key={plano.id}
            initial={semMovimento ? false : { opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.9, delay: i * 0.1, ease: SUAVE }}
            data-cabecalho-escuro
            className={cn(
              'vidro-plano flex flex-col rounded-[28px] border p-7',
              plano.destaque ? 'border-[#8ccf1d]/80' : 'border-white/15'
            )}
          >
            <div className="flex min-h-7 items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-[18px] font-semibold text-white">
                <MarcaMintyo className="h-5 w-5 text-[#a3e635]" /> {plano.nome}
              </p>
              {plano.destaque && P.destaque && <span className="rounded-full bg-[#8ccf1d] px-3 py-1 text-[12px] font-semibold text-[#041a02]">{P.destaque}</span>}
            </div>
            <p className="mt-3 text-[15px] text-white/80">{plano.resumo}</p>
            <p className="mt-1 text-[14px] text-[#b5ec4a]">{P.preco}</p>
            <ul className="mb-7 mt-6 grid gap-2 text-[14px] text-white/80">
              {plano.recursos.map((item) => (
                <li key={item} className="flex items-center gap-2"><Check className="h-4 w-4 shrink-0 text-[#b5ec4a]" strokeWidth={2.4} />{item}</li>
              ))}
            </ul>
            <Link
              to={linkDoPlano(plano)}
              className={cn(
                'mt-auto rounded-full px-6 py-3.5 text-center text-base font-semibold transition-[transform,background-color] duration-300 hover:scale-[1.03] active:scale-95',
                plano.destaque ? 'bg-[#8ccf1d] text-[#041a02] hover:bg-[#a3e635]' : 'bg-white/10 text-white hover:bg-white/[0.16]'
              )}
            >
              {P.botao} {plano.nome}
            </Link>
          </motion.div>
        ))}
      </div>
      </div>
    </section>
  );
}

interface SaiProps {
  /** onde fica a aba em relação à célula: 1 = à direita (a célula sai para a
   *  esquerda); -1/-2 = à esquerda (sai para a direita); 0 = é a própria aba */
  de: number;
  aberto: boolean;
  parado: boolean;
  /** celular: em vez de sair para o lado, a célula sobe de baixo */
  sobe?: boolean;
  atraso?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

/** Célula da tabela que "sai de trás" da aba da Mintyo quando a tabela abre */
function Sai({ de, aberto, parado, sobe, atraso = 0, className, style, children }: SaiProps) {
  const daAba = de === 0;
  const escondida = daAba ? { opacity: 0 } : sobe ? { opacity: 0, y: 24 } : { opacity: 0, x: de * 140 };
  return (
    <motion.div
      className={className}
      style={style}
      initial={parado ? false : escondida}
      animate={aberto ? { opacity: 1, x: 0, y: 0 } : undefined}
      transition={{ duration: daAba ? 0.6 : 1, delay: (daAba ? 0.3 : DEPOIS) + atraso, ease: SUAVE }}
    >
      {children}
    </motion.div>
  );
}

// ---------- celular: a comparação em cartões empilhados ----------

const COLUNAS = [
  { indice: 2, destaque: true }, // Mintyo
  { indice: 1, destaque: false }, // apps por assinatura
  { indice: 0, destaque: false }, // planilha
] as const;

function ComparacaoVertical({ parado }: { parado: boolean }) {
  return (
    <div className="mt-12 flex flex-col gap-3">
      {COLUNAS.map(({ indice, destaque }, i) => (
        <motion.div
          key={indice}
          data-cabecalho-escuro={destaque || undefined}
          initial={parado ? false : { opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.8, delay: i * 0.1, ease: SUAVE }}
          className={cn(
            'relative rounded-[24px] p-5',
            destaque ? 'vidro-plano border border-white/15 text-white' : 'border border-black/[0.06] bg-[#f3f5f3] text-[#101512]'
          )}
        >
          {destaque && (
            <div aria-hidden className="pointer-events-none absolute -inset-8 -z-20 rounded-full bg-[radial-gradient(closest-side,rgb(140_207_29/0.8),rgb(181_236_74/0.3)_60%,transparent)]" />
          )}
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-[16px] font-semibold">
              {destaque && <MarcaMintyo className="h-5 w-5 text-[#8ccf1d]" />}
              {P.colunas[indice]}
            </p>
          </div>
          <ul className="mt-4 space-y-2.5">
            {P.linhas.map((linha) => {
              const tem = linha.valores[indice];
              return (
                <li
                  key={linha.nome}
                  className={cn(
                    'flex items-center gap-2.5 text-[14px]',
                    tem ? (destaque ? 'text-white/90' : 'text-[#101512]/85') : destaque ? 'text-white/35' : 'text-[#101512]/35'
                  )}
                >
                  {tem
                    ? <Check className={cn('h-4 w-4 shrink-0', destaque ? 'text-[#a3e635]' : 'text-[#101512]/70')} strokeWidth={2.4} />
                    : <Minus className="h-4 w-4 shrink-0 opacity-60" />}
                  {linha.nome}
                </li>
              );
            })}
          </ul>
        </motion.div>
      ))}
    </div>
  );
}
