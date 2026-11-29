import LogoMintyo from '@/site/componentes/LogoMintyo';
import { useCallback, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MotionConfig, motion } from 'framer-motion';
import Globo from '@/site/componentes/Globo';
import FormEntrar from '@/site/acesso/FormEntrar';
import FormCriarConta from '@/site/acesso/FormCriarConta';
import { cn } from '@/site/componentes/cn';
import { ACESSO, BOTOES } from '@/site/textos';
import { ROTAS_SITE } from '@/site/rotas';
import { ROUTES } from '@/constants/navigation';

type Modo = 'entrar' | 'criarConta';

const SUAVE = [0.16, 1, 0.3, 1] as const;

const ABAS = [
  { modo: 'entrar', rota: ROTAS_SITE.entrar },
  { modo: 'criarConta', rota: ROTAS_SITE.criarConta },
] as const;

// Telas /entrar e /criar-conta.
export default function Acesso({ modo }: { modo: Modo }) {
  const navigate = useNavigate();
  const local = useLocation();
  const state: unknown = local.state;

  useEffect(() => {
    document.title = `${modo === 'entrar' ? ACESSO.entrar.titulo : ACESSO.criarConta.titulo} · Mintyo`;
  }, [modo]);

  // Volta para a tela do painel que pediu o login (só caminhos internos)
  const abrirPainel = useCallback(() => {
    const destino = typeof state === 'object' && state !== null && 'voltarPara' in state ? state.voltarPara : null;
    const interno = typeof destino === 'string' && destino.startsWith('/') && !destino.startsWith('//');
    void navigate(interno ? destino : ROUTES.visaoGeral, { replace: true });
  }, [navigate, state]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative isolate h-svh overflow-y-auto overscroll-none bg-[#0b0e0c] text-white">
        {/* horizonte da Mintyo nascendo no pé da tela */}
        <Globo className="pointer-events-none fixed inset-0 -z-10" horizonte={0.92} />

        <div className="flex min-h-full flex-col items-center justify-center px-5 py-6 baixa:py-4">
          <motion.main
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: SUAVE }}
            className="w-full max-w-[380px]"
          >
            <Link to={ROTAS_SITE.inicio} aria-label="Mintyo, voltar ao site" className="mx-auto mb-7 block w-fit baixa:mb-4">
              <LogoMintyo fundo="escuro" className="text-[30px] text-white baixa:text-[24px]" />
            </Link>

            {/* abas: a pílula clara desliza para a aba ativa */}
            <nav aria-label="Acesso" className="mb-7 grid grid-cols-2 rounded-xl border border-white/10 bg-black/40 p-1 baixa:mb-5">
              {ABAS.map((aba) => {
                const ativa = aba.modo === modo;
                return (
                  <Link
                    key={aba.modo}
                    to={{ pathname: aba.rota, search: local.search }}
                    replace
                    state={state}
                    aria-current={ativa ? 'page' : undefined}
                    className={cn(
                      'relative rounded-lg py-2 text-center text-[14px] font-medium transition-colors duration-200',
                      ativa ? 'text-white' : 'text-white/45 hover:text-white/80'
                    )}
                  >
                    {ativa && (
                      <motion.span
                        layoutId="aba-acesso"
                        transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                        className="absolute inset-0 rounded-lg border border-white/10 bg-white/[0.08]"
                      />
                    )}
                    <span className="relative">{ACESSO.abas[aba.modo]}</span>
                  </Link>
                );
              })}
            </nav>

            {modo === 'entrar' ? <FormEntrar aoEntrar={abrirPainel} /> : <FormCriarConta aoCriar={abrirPainel} />}

            <p className="mt-5 text-center text-[14px] text-white/60">
              {ACESSO.demo}{' '}
              <Link to={ROTAS_SITE.demo} className="font-semibold text-[#a3e635] hover:underline">{BOTOES.verDemo}</Link>
            </p>
          </motion.main>
        </div>
      </div>
    </MotionConfig>
  );
}
