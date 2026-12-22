import LogoMintyo from '@/site/componentes/LogoMintyo';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import BotaoBrilho from '@/site/componentes/BotaoBrilho';
import { cn } from '@/site/componentes/cn';
import { BOTOES, MENU } from '@/site/textos';
import { ROTAS_SITE } from '@/site/rotas';
import { CADASTRO_ABERTO } from '@/site/cadastro';

export default function Cabecalho() {
  const [rolou, setRolou] = useState(false);
  const [claro, setClaro] = useState(false);
  const [menuAberto, setMenuAberto] = useState(false);

  useEffect(() => {
    const folha = document.querySelector('[data-fundo-claro]');
    const cartaoEscuroEm = (x: number) => {
      const el = document.elementsFromPoint(x, 44).find((e) => !e.closest('header'));
      return !!el?.closest('[data-cabecalho-escuro]');
    };
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      const abertura = document.getElementById('inicio');
      setRolou(window.scrollY > (abertura ? abertura.offsetHeight - 100 : 24));
      const naFolha = !!folha && folha.getBoundingClientRect().top <= 44;
      const W = window.innerWidth;
      const escuros = naFolha ? [0.25, 0.5, 0.75].filter((f) => cartaoEscuroEm(W * f)).length : 0;
      setClaro(naFolha && escuros < 2);
    };
    const aoRolar = () => { if (!quadro) quadro = requestAnimationFrame(medir); };
    medir();
    window.addEventListener('scroll', aoRolar, { passive: true });
    return () => { window.removeEventListener('scroll', aoRolar); cancelAnimationFrame(quadro); };
  }, []);

  useEffect(() => {
    if (!menuAberto) return;
    document.body.style.overflow = 'hidden';
    const aoTeclar = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuAberto(false); };
    window.addEventListener('keydown', aoTeclar);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', aoTeclar);
    };
  }, [menuAberto]);

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-4 pt-2">
      <div
        className={cn(
          'mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 rounded-full pl-4 pr-2 md:h-[80px] md:pl-8 md:pr-4 xl:pl-10',
          'border transition-[background-color,border-color,box-shadow,backdrop-filter] duration-500',
          !rolou
            ? 'border-transparent bg-transparent md:pt-3'
            : claro
              ? 'border-black/[0.06] bg-white/75 backdrop-blur-xl backdrop-saturate-150 shadow-[inset_0_1px_0_rgb(255_255_255/0.9),0_12px_40px_-16px_rgb(16_21_18/0.25)]'
              : 'border-white/10 bg-black/45 backdrop-blur-xl backdrop-saturate-150 shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_12px_40px_-12px_rgb(0_0_0/0.8)]'
        )}
      >
        <a href="#" aria-label="Mintyo, início" className="shrink-0">
          <LogoMintyo fundo={claro ? 'claro' : 'escuro'} className={`text-[26px] md:text-[30px] ${claro ? 'text-[#101512]' : 'text-white'}`} />
        </a>

        {rolou && <MenuComputador claro={claro} />}

        <div className="flex items-center gap-1 md:gap-4">
          {!rolou && (
            <Link to={ROTAS_SITE.entrar} className="group hidden h-11 items-center gap-6 rounded-full border border-white/10 bg-black/20 pl-5 pr-1.5 text-[14px] font-medium text-white backdrop-blur-md sm:flex">
              {BOTOES.entrar}
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[#8ccf1d] text-[#04210c] transition-transform duration-300 group-hover:rotate-45">
                <ArrowUpRight size={16} />
              </span>
            </Link>
          )}
          {rolou && <Link
            to={ROTAS_SITE.entrar}
            className={cn(
              'hidden rounded-full px-4 py-2 text-[17px] font-medium transition-colors duration-300 hover:text-[#8ccf1d] sm:block',
              claro ? 'text-[#101512]/85' : 'text-white/90'
            )}
          >
            {BOTOES.entrar}
          </Link>}
          {rolou && <div className="hidden sm:block">
            <BotaoBrilho cheio={claro} para={CADASTRO_ABERTO ? ROTAS_SITE.criarConta : ROTAS_SITE.demo} className="px-14 py-[9px] text-[15px] leading-5">{CADASTRO_ABERTO ? BOTOES.sejaMintyo : BOTOES.verDemoCurto}</BotaoBrilho>
          </div>}

          <button
            type="button"
            onClick={() => setMenuAberto(true)}
            aria-label="Abrir menu"
            aria-expanded={menuAberto}
            className={cn(
              'flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-300 xl:hidden',
              claro ? 'text-[#101512] hover:bg-black/5' : 'text-white hover:bg-white/10'
            )}
          >
            <Menu size={22} />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {menuAberto && <MenuCelular claro={claro} aoFechar={() => setMenuAberto(false)} />}
      </AnimatePresence>
    </header>
  );
}

function MenuComputador({ claro }: { claro: boolean }) {
  const [emFoco, setEmFoco] = useState<string | null>(null);

  return (
    <nav aria-label="Principal" className="hidden xl:block">
      <ul
        onMouseLeave={() => setEmFoco(null)}
        className={cn(
          'flex items-center rounded-full border p-1 backdrop-blur-md transition-colors duration-500',
          claro ? 'border-black/[0.08] bg-black/[0.03]' : 'border-white/10 bg-white/[0.04] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]'
        )}
      >
        {MENU.map((item) => {
          const ativo = emFoco === item.ancora;
          return (
            <li key={item.ancora} className="relative">
              <a
                href={item.ancora}
                onMouseEnter={() => setEmFoco(item.ancora)}
                onFocus={() => setEmFoco(item.ancora)}
                onBlur={() => setEmFoco(null)}
                className={cn(
                  'relative z-10 block rounded-full px-5 py-[5px] text-[16px] font-medium tracking-[-0.01em] transition-colors duration-300 outline-none',
                  claro ? (ativo ? 'text-[#101512]' : 'text-[#101512]/60') : ativo ? 'text-white' : 'text-[#e6e8eb]/70'
                )}
              >
                {item.rotulo}
              </a>
              {ativo && (
                <motion.span
                  layoutId="menu-destaque"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  className={cn('absolute inset-0 rounded-full border', claro ? 'border-black/15' : 'border-white/25')}
                />
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const SUAVE = [0.16, 1, 0.3, 1] as const;

function MenuCelular({ aoFechar, claro }: { aoFechar: () => void; claro: boolean }) {
  const itens = [...MENU, { rotulo: BOTOES.entrar, ancora: '' }];
  const corItem = cn('block py-3 text-[19px] font-medium transition-colors duration-300 hover:text-[#8ccf1d]', claro ? 'text-[#101512]/90' : 'text-white/90');
  return (
    <div className="fixed inset-0 z-50 xl:hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <motion.button
        type="button"
        aria-label="Fechar menu"
        tabIndex={-1}
        onClick={aoFechar}
        className="absolute inset-0 cursor-default"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.4 }}
      />

      <motion.div
        className={cn(
          'absolute inset-x-0 top-0 overflow-hidden rounded-b-[28px] border-b px-4 pb-6 pt-2 backdrop-blur-[40px] backdrop-saturate-[1.8]',
          claro
            ? 'border-black/[0.06] bg-white/70 shadow-[0_30px_60px_-20px_rgb(16_21_18/0.3)]'
            : 'border-white/10 bg-white/[0.04] shadow-[inset_0_-1px_0_rgb(255_255_255/0.06),0_30px_60px_-20px_rgb(0_0_0/0.6)]'
        )}
        initial={{ clipPath: 'inset(0 0 100% 0 round 0 0 28px 28px)' }}
        animate={{ clipPath: 'inset(0 0 0% 0 round 0 0 28px 28px)' }}
        exit={{ clipPath: 'inset(0 0 100% 0 round 0 0 28px 28px)', transition: { duration: 0.45, ease: [0.7, 0, 0.84, 0] } }}
        transition={{ duration: 0.7, ease: SUAVE }}
      >
        <div className="relative flex h-16 items-center justify-between pl-4 pr-2">
          <LogoMintyo fundo={claro ? 'claro' : 'escuro'} className={`text-[26px] ${claro ? 'text-[#101512]' : 'text-white'}`} />
          <motion.button
            type="button"
            onClick={aoFechar}
            aria-label="Fechar menu"
            className={cn('flex h-10 w-10 items-center justify-center rounded-full', claro ? 'text-[#101512] hover:bg-black/5' : 'text-white hover:bg-white/10')}
            initial={{ rotate: -90, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.15, ease: SUAVE }}
          >
            <X size={24} />
          </motion.button>
        </div>

        <nav aria-label="Principal" className="relative mt-4 px-4">
          <ul>
            {itens.map((item, i) => (
              <motion.li
                key={item.rotulo}
                initial={{ opacity: 0, x: -28, filter: 'blur(8px)' }}
                animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                transition={{ duration: 0.6, delay: 0.18 + i * 0.06, ease: SUAVE }}
              >
                {item.ancora ? (
                  <a href={item.ancora} onClick={aoFechar} className={corItem}>
                    {item.rotulo}
                  </a>
                ) : (
                  <Link to={ROTAS_SITE.entrar} onClick={aoFechar} className={corItem}>
                    {item.rotulo}
                  </Link>
                )}
              </motion.li>
            ))}
          </ul>
        </nav>

        <motion.div
          className="relative mt-5 px-1"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, transition: { duration: 0.15 } }}
          transition={{ duration: 0.6, delay: 0.18 + itens.length * 0.06, ease: SUAVE }}
        >
          {CADASTRO_ABERTO && <Link to={ROTAS_SITE.demo} onClick={aoFechar} className={cn('mb-2.5 block rounded-2xl border py-3.5 text-center text-base font-semibold', claro ? 'border-black/15 text-[#101512]' : 'border-white/20 text-white')}>
            {BOTOES.verDemo}
          </Link>}
          <Link
            to={CADASTRO_ABERTO ? ROTAS_SITE.criarConta : ROTAS_SITE.demo}
            onClick={aoFechar}
            className={cn(
              'block rounded-2xl py-3.5 text-center text-base font-semibold transition-transform duration-300 active:scale-[0.98]',
              claro ? 'bg-[#101512] text-white' : 'bg-white text-[#1c2a08]'
            )}
          >
            {CADASTRO_ABERTO ? BOTOES.sejaMintyo : BOTOES.verDemoCurto}
          </Link>
        </motion.div>
      </motion.div>
    </div>
  );
}
