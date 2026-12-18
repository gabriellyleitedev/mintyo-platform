import { useCallback, useEffect, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import SetaMintyo from '@/components/ui/SetaMintyo';
import { useAuth } from '@/context/AuthContext';
import { enquadrar, type Caixa } from './enquadrar';
import { EVENTO_TOUR, PASSOS_POR_ROTA, esquecerTour, marcarTourVisto, tourVisto, type Passo } from './passos';
import { ROUTES } from '@/constants/navigation';

const DURACAO_MS = 3800;
const MOVIMENTO = '0.55s cubic-bezier(0.22, 1, 0.36, 1)';

function recorte({ left, top, width, height }: Caixa) {
  const f = 10, r = 24;
  const x = left - f, y = top - f, w = width + 2 * f, h = height + 2 * f;
  const tela = `M0 0H${window.innerWidth}V${window.innerHeight}H0Z`;
  const furo = `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
  return `path(evenodd, "${tela}${furo}")`;
}

export default function Tour({ palco, pronto }: { palco: RefObject<HTMLDivElement | null>; pronto: boolean }) {
  const { usuario } = useAuth();
  const id = usuario?.id;
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [aberto, setAberto] = useState<{ rota: string; indice: number } | null>(null);
  const [rodada, setRodada] = useState(0);

  useEffect(() => {
    if (!pronto || !id || !PASSOS_POR_ROTA[pathname] || tourVisto(id, pathname)) return;
    const espera = setTimeout(() => setAberto({ rota: pathname, indice: 0 }), pathname === ROUTES.visaoGeral ? 2600 : 900);
    return () => clearTimeout(espera);
  }, [pronto, id, pathname, rodada]);

  useEffect(() => {
    const rever = () => {
      if (id) esquecerTour(id);
      setRodada((n) => n + 1);
      void navigate(ROUTES.visaoGeral);
    };
    window.addEventListener(EVENTO_TOUR, rever);
    return () => window.removeEventListener(EVENTO_TOUR, rever);
  }, [id, navigate]);

  const fechar = useCallback(() => {
    if (id) marcarTourVisto(id, pathname);
    setAberto(null);
  }, [id, pathname]);

  const passos = PASSOS_POR_ROTA[pathname];
  if (!aberto || aberto.rota !== pathname || !passos) return null;
  const { indice } = aberto;
  const avancar = () => (indice + 1 < passos.length ? setAberto({ rota: pathname, indice: indice + 1 }) : fechar());
  return <Parada passos={passos} indice={indice} palco={palco} aoAvancar={avancar} aoFechar={fechar} />;
}

interface ParadaProps {
  passos: readonly Passo[];
  indice: number;
  palco: RefObject<HTMLDivElement | null>;
  aoAvancar: () => void;
  aoFechar: () => void;
}

function Parada({ passos, indice, palco, aoAvancar, aoFechar }: ParadaProps) {
  const passo = passos[indice];
  const ultimo = indice === passos.length - 1;
  const parado = useReducedMotion() ?? false;
  const [foco, setFoco] = useState<{ indice: number; caixa: Caixa | null } | null>(null);
  const pronta = foco?.indice === indice;

  useEffect(() => {
    const raiz = palco.current;
    if (!raiz) return;
    let tentativas = 0;
    let espera: ReturnType<typeof setTimeout>;
    const ajustes: ReturnType<typeof setTimeout>[] = [];

    let anterior = '';

    const mirar = () => {
      const el = [...raiz.querySelectorAll<HTMLElement>(passo.alvo)].find((e) => e.offsetWidth > 0);
      if (!el) {
        if (++tentativas < 30) espera = setTimeout(mirar, 100);
        else setFoco({ indice, caixa: null });
        return;
      }
      const atual = raiz.style.transform;
      raiz.style.transition = 'none';
      raiz.style.transform = '';
      el.style.scrollMarginTop = '96px';
      el.scrollIntoView({ block: el.offsetHeight > window.innerHeight * 0.45 ? 'start' : 'center', behavior: 'instant' });
      const r = el.getBoundingClientRect();
      const medida = [r.left, r.top, r.width, r.height].map(Math.round).join();
      if (medida !== anterior && ++tentativas < 30) {
        anterior = medida;
        raiz.style.transform = atual;
        espera = setTimeout(mirar, 100);
        return;
      }
      const tela = { width: window.innerWidth, height: window.innerHeight };
      const { escala, x, y, foco: caixa } = enquadrar(r, tela);
      if (parado) {
        setFoco({ indice, caixa: r });
        return;
      }
      raiz.style.transformOrigin = '0 0';
      raiz.style.transform = atual;
      void raiz.offsetWidth;
      raiz.style.transition = `transform ${MOVIMENTO}`;
      raiz.style.transform = `translate(${x}px, ${y}px) scale(${escala})`;
      setFoco({ indice, caixa });
      ajustes.push(...[650, 1300].map((ms) => setTimeout(() => setFoco({ indice, caixa: el.getBoundingClientRect() }), ms)));
    };

    espera = setTimeout(mirar, 100);
    return () => [espera, ...ajustes].forEach(clearTimeout);
  }, [indice, passo.alvo, palco, parado]);

  useEffect(() => {
    const raiz = palco.current;
    return () => {
      if (!raiz) return;
      raiz.style.transform = '';
      raiz.style.transition = '';
    };
  }, [palco]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar();
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [aoFechar]);

  const caixa = foco?.caixa;

  return createPortal(
    <div className="fixed inset-0 z-[600]" role="dialog" aria-modal="true" aria-label="Apresentação do painel">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-[#040805]/55 backdrop-blur-[7px]"
        style={caixa ? { clipPath: recorte(caixa), transition: parado ? undefined : `clip-path ${MOVIMENTO}` } : undefined}
      />

      {caixa && !parado && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none fixed left-0 top-0"
          initial={{ x: window.innerWidth / 2, y: window.innerHeight / 2 }}
          animate={{ x: caixa.left + caixa.width * 0.62, y: caixa.top + Math.min(caixa.height * 0.6, window.innerHeight * 0.45) }}
          transition={{ type: 'spring', stiffness: 170, damping: 24 }}
        >
          <motion.span
            key={indice}
            className="absolute -left-4 -top-4 h-8 w-8 rounded-full bg-[#8ccf1d]/50"
            initial={{ scale: 0.3, opacity: 0 }}
            animate={{ scale: [0.3, 1.8], opacity: [1, 0] }}
            transition={{ duration: 0.6, delay: 0.6 }}
          />
          <SetaMintyo />
        </motion.div>
      )}

      <div className="fixed inset-x-3 bottom-4 flex justify-center md:bottom-8">
        <div className="w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-[#111512]/95 text-white shadow-2xl backdrop-blur-xl">
            <motion.div
              key={indice}
              className="px-5 pt-4"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              aria-live="polite"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a3e635]">{passo.titulo}</p>
              <p className="mt-1 min-h-12 text-[16px] leading-6">{passo.texto}</p>
            </motion.div>
          <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-3">
            <div className="flex gap-1.5" aria-label={`Parada ${indice + 1} de ${passos.length}`}>
              {passos.map((p, i) => (
                <span key={p.alvo} className="relative h-1.5 w-5 overflow-hidden rounded-full bg-white/15">
                  {i < indice && <span className="absolute inset-0 bg-[#8ccf1d]" />}
                  {i === indice && pronta && (
                    <motion.span
                      key={indice}
                      className="absolute inset-0 origin-left bg-[#8ccf1d]"
                      initial={{ scaleX: parado ? 1 : 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: parado ? 0 : DURACAO_MS / 1000, ease: 'linear' }}
                      onAnimationComplete={parado ? undefined : aoAvancar}
                    />
                  )}
                </span>
              ))}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {!ultimo && <button type="button" onClick={aoFechar} className="h-9 cursor-pointer rounded-full px-3 text-sm text-white/60 hover:text-white">Pular</button>}
              <button type="button" autoFocus onClick={aoAvancar} className="h-9 cursor-pointer rounded-full bg-[#8ccf1d] px-4 text-sm font-semibold text-[#041a02]">
                {ultimo ? 'Entendi' : 'Próximo'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
