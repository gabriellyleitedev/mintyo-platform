import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { Grip, LogOut, Search, type LucideIcon } from 'lucide-react';
import { usePessoal } from '@/api/negocio';
import { useAuth } from '@/context/AuthContext';
import { NAV_ITEMS, nomeDaTela, ROUTES, rotaAtiva, type Rota } from '@/constants/navigation';

interface AtalhoDock {
    href: Rota;
    icon: LucideIcon;
    label: string;
}

const atalho = (href: Rota): AtalhoDock => {
    const item = NAV_ITEMS.find((i) => i.href === href);
    if (!item) throw new Error(`Rota ${href} não está em NAV_ITEMS`);
    return { href, icon: item.icon, label: item.name };
};

const ATALHOS = [
    atalho(ROUTES.visaoGeral),
    atalho(ROUTES.evolucaoSaldo),
    atalho(ROUTES.contas),
    atalho(ROUTES.resultado),
];

const ALTURA = 66;           // faixa das abas (a área segura do iPhone soma embaixo)
const RAIO = 28;             // cantos de cima da barra
const BOLHA = 52;            // diâmetro do círculo ativo
const BOLHA_Y = 6;           // centro da bolha, em px abaixo da borda de cima da barra
const FOLGA = 6;             // anel vazio entre a bolha e o entalhe
const OMBRO = 18;            // largura da curva que leva a borda para dentro do entalhe
const RESPIRO = 22;          // margem lateral mínima das abas: o entalhe não invade o canto
const LARGURA_ABAS = 480;    // no iPad a barra vai de ponta a ponta, mas as abas ficam no centro

function contorno(largura: number, h: number, cx: number): string {
    const w = largura;
    const r = RAIO;
    const R = BOLHA / 2 + FOLGA; // raio do arco do entalhe
    const y = BOLHA_Y;
    const ini = Math.max(cx - R - OMBRO, r);
    const fim = Math.min(cx + R + OMBRO, w - r);
    return [
        `M ${r} 0`,
        `L ${ini} 0`,
        `C ${cx - R - OMBRO * 0.35} 0 ${cx - R} ${y - 10} ${cx - R} ${y}`,
        `A ${R} ${R} 0 0 0 ${cx + R} ${y}`,
        `C ${cx + R} ${y - 10} ${cx + R + OMBRO * 0.35} 0 ${fim} 0`,
        `L ${w - r} 0`,
        `Q ${w} 0 ${w} ${r}`,
        `L ${w} ${h}`,
        `L 0 ${h}`,
        `L 0 ${r}`,
        `Q 0 0 ${r} 0`,
        'Z',
    ].join(' ');
}

interface MobileDockProps {
    onOpenSearch: () => void;
}

const MobileDock = ({ onOpenSearch }: MobileDockProps) => {
    const pessoal = usePessoal();
    const { pathname } = useLocation();
    const [maisAberto, setMaisAberto] = useState(false);
    const [rotaAnterior, setRotaAnterior] = useState(pathname);
    const reduzir = useReducedMotion();
    const navigate = useNavigate();
    // Aba tocada, antes de a rota mudar: a bolha já vai para lá no toque
    const [destino, setDestino] = useState<number | null>(null);

    if (rotaAnterior !== pathname) {
        setRotaAnterior(pathname);
        setMaisAberto(false);
        setDestino(null);
    }

    const irPara = (e: MouseEvent<HTMLAnchorElement>, i: number, href: string) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // nova aba etc.
        e.preventDefault();
        if (href === pathname) return;
        setDestino(i);
        window.setTimeout(() => navigate(href), reduzir ? 0 : 280);
    };

    useEffect(() => {
        if (!maisAberto) return;
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMaisAberto(false);
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [maisAberto]);

    const indiceRota = ATALHOS.findIndex((a) => rotaAtiva(pathname, NAV_ITEMS.find((i) => i.href === a.href)!));
    const ativo = destino ?? (maisAberto || indiceRota === -1 ? ATALHOS.length : indiceRota);
    const totalAbas = ATALHOS.length + 1;

    const barraRef = useRef<HTMLDivElement>(null);
    const [{ largura, altura }, setMedidas] = useState({ largura: 0, altura: ALTURA });
    useEffect(() => {
        const el = barraRef.current;
        if (!el) return;
        const observador = new ResizeObserver(([e]) => setMedidas({ largura: e.contentRect.width, altura: e.contentRect.height }));
        observador.observe(el);
        return () => observador.disconnect();
    }, []);

    const margem = Math.max(RESPIRO, (largura - LARGURA_ABAS) / 2);
    const centroAlvo = largura > 0 ? margem + ((largura - 2 * margem) / totalAbas) * (ativo + 0.5) : 0;
    const centro = useSpring(centroAlvo, reduzir ? { duration: 0 } : { stiffness: 380, damping: 30, mass: 0.9 });
    useEffect(() => { centro.set(centroAlvo); }, [centro, centroAlvo]);
    const caminho = useTransform(centro, (cx) => contorno(largura || 1, altura, cx));
    const recorte = useTransform(caminho, (d) => `path('${d}')`);
    const bolhaX = useTransform(centro, (cx) => cx - BOLHA / 2);

    const IconeAtivo = ativo < ATALHOS.length ? ATALHOS[ativo].icon : Grip;

    return (
        <>
            <div className="md:hidden fixed bottom-0 inset-x-0 z-[100] pointer-events-none">
                <nav aria-label="Navegação principal" className="relative pointer-events-auto">
                    <div ref={barraRef} className="relative pb-[env(safe-area-inset-bottom)]">
                        {largura > 0 && (
                            <>
                                <div aria-hidden="true" className="absolute inset-x-0 -top-8 h-8 bg-gradient-to-t from-black/25 to-transparent pointer-events-none" />
                                <motion.div
                                    aria-hidden="true"
                                    className="vidro-dock absolute inset-0"
                                    style={{ clipPath: recorte, WebkitClipPath: recorte }}
                                >
                                    <div className="absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-white/[0.14] to-transparent" />
                                    <div className="absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-white/[0.05] to-transparent" />
                                </motion.div>
                                <svg aria-hidden="true" className="absolute inset-0 overflow-visible pointer-events-none" width={largura} height={altura}>
                                    <defs>
                                        <linearGradient id="dock-borda" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.6" />
                                            <stop offset="60%" stopColor="#ffffff" stopOpacity="0.08" />
                                            <stop offset="100%" stopColor="var(--tema-fg)" stopOpacity="0" />
                                        </linearGradient>
                                    </defs>
                                    <motion.path d={caminho} fill="none" stroke="url(#dock-borda)" strokeWidth={1.25} />
                                </svg>

                                <motion.div
                                    aria-hidden="true"
                                    className="absolute top-0 left-0 pointer-events-none"
                                    style={{ x: bolhaX, y: BOLHA_Y - BOLHA / 2, width: BOLHA, height: BOLHA }}
                                >
                                    <div className="w-full h-full rounded-full flex items-center justify-center bg-fg text-surface
                                        shadow-[0_8px_18px_-6px_var(--tema-sombra),inset_0_-2px_4px_rgba(0,0,0,0.12)]"
                                    >
                                        <IconeAtivo size={21} strokeWidth={2} />
                                    </div>
                                </motion.div>
                            </>
                        )}

                        <div className="relative grid" style={{ height: ALTURA, gridTemplateColumns: `repeat(${totalAbas}, 1fr)`, paddingInline: margem }}>
                            {ATALHOS.map(({ href, icon: Icone, label }, i) => (
                                <Link
                                    key={href}
                                    to={href}
                                    aria-label={nomeDaTela(label, pessoal)}
                                    aria-current={i === indiceRota ? 'page' : undefined}
                                    onClick={(e) => irPara(e, i, href)}
                                    className="flex items-center justify-center text-fg-muted active:scale-90 transition-transform"
                                >
                                    <IconeAba ativo={i === ativo}><Icone size={21} strokeWidth={1.5} /></IconeAba>
                                </Link>
                            ))}
                            <button
                                type="button"
                                onClick={() => setMaisAberto(true)}
                                aria-label="Mais opções"
                                aria-haspopup="dialog"
                                aria-expanded={maisAberto}
                                className="flex items-center justify-center text-fg-muted cursor-pointer active:scale-90 transition-transform"
                            >
                                <IconeAba ativo={ativo === ATALHOS.length}><Grip size={21} strokeWidth={1.5} /></IconeAba>
                            </button>
                        </div>
                    </div>
                </nav>
            </div>

            <AnimatePresence>
                {maisAberto && (
                    <>
                        <motion.div
                            className="md:hidden fixed inset-0 z-[110] bg-black/20 backdrop-blur-md backdrop-saturate-150"
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            onClick={() => setMaisAberto(false)}
                        />
                        <motion.div
                            role="dialog"
                            aria-modal="true"
                            aria-label="Mais opções"
                            className="vidro-forte md:hidden fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[120] max-h-[85dvh] overflow-y-auto overscroll-contain rounded-[30px] p-2"
                            initial={{ y: '110%' }} animate={{ y: 0 }} exit={{ y: '110%' }}
                            transition={{ type: 'spring', stiffness: 420, damping: 40 }}
                        >
                            <FolhaMenu
                                pathname={pathname}
                                aoFechar={() => setMaisAberto(false)}
                                aoBuscar={() => { setMaisAberto(false); onOpenSearch(); }}
                            />
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </>
    );
};

const ACOES_RAPIDAS = [
    { tipo: 'Entrada', rotulo: 'Recebi' },
    { tipo: 'Saída', rotulo: 'Gastei' },
    { tipo: 'Investimento', rotulo: 'Investi' },
] as const;

const TELAS = NAV_ITEMS.filter((i) => i.section === 'Geral' || i.href === ROUTES.configuracoes);

interface FolhaMenuProps {
    pathname: string;
    aoFechar: () => void;
    aoBuscar: () => void;
}

function FolhaMenu({ pathname, aoFechar, aoBuscar }: FolhaMenuProps) {
    const pessoal = usePessoal();
    const { demo, sair } = useAuth();
    const linha = 'flex h-12 w-full items-center gap-3 rounded-2xl px-3 text-[15px] active:bg-fg/[0.08]';

    return (
        <>
            <button type="button" onClick={aoBuscar} className={`${linha} cursor-pointer text-fg-subtle`}>
                <Search size={18} strokeWidth={1.75} /> Buscar
            </button>

            <ul className="border-y border-line py-1">
                {TELAS.map((item) => {
                    const atual = rotaAtiva(pathname, item);
                    return (
                        <li key={item.href}>
                            <Link
                                to={item.href}
                                aria-current={atual ? 'page' : undefined}
                                onClick={aoFechar}
                                className={`${linha} ${atual ? 'bg-fg/[0.06] text-marca' : 'text-fg'}`}
                            >
                                <item.icon size={18} strokeWidth={1.75} className={atual ? '' : 'text-fg-subtle'} />
                                {nomeDaTela(item.name, pessoal)}
                            </Link>
                        </li>
                    );
                })}
            </ul>

            <div className="grid grid-cols-3 gap-1 pt-1">
                {ACOES_RAPIDAS.map(({ tipo, rotulo }) => (
                    <Link
                        key={tipo}
                        to={`${ROUTES.lancamento}?tipo=${encodeURIComponent(tipo)}`}
                        onClick={aoFechar}
                        className="flex h-11 items-center justify-center rounded-2xl text-sm text-fg-muted active:bg-fg/[0.08]"
                    >
                        {rotulo}
                    </Link>
                ))}
            </div>

            {!demo && (
                <button type="button" onClick={() => { aoFechar(); void sair(); }} className={`${linha} mt-1 cursor-pointer border-t border-line text-red-500`}>
                    <LogOut size={18} strokeWidth={1.75} /> Sair
                </button>
            )}
        </>
    );
}

function IconeAba({ ativo, children }: { ativo: boolean; children: ReactNode }) {
    return (
        <motion.span
            animate={{ opacity: ativo ? 0 : 1, y: ativo ? 10 : 0 }}
            transition={{ duration: 0.2 }}
            className="flex"
        >
            {children}
        </motion.span>
    );
}

export default MobileDock;
