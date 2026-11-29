import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LogOut, Search, type LucideIcon } from 'lucide-react';
import { NAV_ITEMS, ROUTES } from '@/constants/navigation';
import { useAuth } from '@/context/AuthContext';
import ConteudoAvatar from '@/components/ui/Avatar';
import MarcaMintyo from '@/site/componentes/MarcaMintyo';

// Menu do desktop: uma pílula de vidro flutuando à esquerda (vidro da Apple: blur pesado, brilho na
// borda de cima e sombra funda). Só ícones; o nome de cada tela aparece numa ficha ao lado, no
// hover ou no foco do teclado. A tela ativa é a bolinha clara, sem cor: monocromático e limpo.

interface SidebarProps {
    onOpenSearch: () => void;
    /**
     * Modo foco: a pílula sai do fluxo na hora (o conteúdo ganha a largura de uma vez) e desliza
     * para fora com transform.
     */
    oculta?: boolean;
}

const GERAL = NAV_ITEMS.filter((item) => item.section === 'Geral');
const SISTEMA = NAV_ITEMS.filter((item) => item.section === 'Sistema');

// Vidro no mesmo grafite do painel: degradê claro em cima, blur forte e saturação, borda fina e luz na aresta de cima
const VIDRO =
    'bg-[linear-gradient(180deg,rgba(255,255,255,0.09),rgba(255,255,255,0.02)_45%,rgba(255,255,255,0.04)),linear-gradient(rgba(21,26,22,0.72),rgba(21,26,22,0.72))] ' +
    'backdrop-blur-[28px] backdrop-saturate-[180%] border border-white/[0.1] ' +
    'shadow-[inset_0_1px_0_rgba(255,255,255,0.35),inset_0_-1px_0_rgba(255,255,255,0.08),inset_0_0_24px_rgba(255,255,255,0.04),0_30px_60px_-18px_rgba(0,0,0,0.85),0_4px_14px_rgba(0,0,0,0.45)]';

const Sidebar = ({ onOpenSearch, oculta = false }: SidebarProps) => {
    const { pathname } = useLocation();
    const { sair } = useAuth();

    return (
        <aside
            className={`relative z-50 hidden md:flex h-screen w-[96px] shrink-0 items-center justify-center transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                oculta ? 'absolute inset-y-0 left-0 -translate-x-full opacity-0 pointer-events-none' : ''
            }`}
            aria-hidden={oculta || undefined}
            inert={oculta || undefined}
        >
            {/* Luz atrás da pílula: o vidro precisa de algo por trás para aparecer */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                <div className="absolute left-1/2 top-[32%] h-56 w-24 -translate-x-1/2 rounded-full bg-white/[0.07] blur-[60px]" />
                <div className="absolute left-1/2 top-[62%] h-40 w-20 -translate-x-1/2 rounded-full bg-white/[0.08] blur-[50px]" />
            </div>

            <nav aria-label="Menu" className={`relative flex flex-col items-center gap-2 rounded-full p-2 ${VIDRO}`}>
                {/* Símbolo da marca no topo */}
                <Link to={ROUTES.visaoGeral} aria-label="Mintyo, início" className="grid h-11 w-11 place-items-center rounded-full">
                    <MarcaMintyo className="h-7 w-7 text-brand" />
                </Link>

                {/* Telas principais, numa cápsula mais clara (como o grupo de cima da referência) */}
                <ul className="flex flex-col gap-1 rounded-full bg-white/[0.06] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                    {GERAL.map((item) => (
                        <ItemMenu key={item.href} name={item.name} href={item.href} icon={item.icon} ativo={pathname === item.href} />
                    ))}
                </ul>

                <span aria-hidden="true" className="my-1 h-px w-8 bg-white/[0.12]" />

                <ul className="flex flex-col gap-1">
                    <li>
                        <BotaoPilula rotulo="Buscar · Ctrl K" onClick={onOpenSearch}>
                            <Search size={18} strokeWidth={1.75} />
                        </BotaoPilula>
                    </li>
                    {SISTEMA.map((item) => (
                        <ItemMenu key={item.href} name={item.name} href={item.href} icon={item.icon} ativo={pathname === item.href} />
                    ))}
                </ul>

                <span aria-hidden="true" className="my-1 h-px w-8 bg-white/[0.12]" />

                {/* Conta */}
                <Link
                    to={ROUTES.configuracoes}
                    aria-label="Sua conta"
                    className="group relative grid h-11 w-11 place-items-center rounded-full"
                >
                    <span className="rounded-full bg-white/[0.18] p-[1.5px]">
                        <span className="grid h-8 w-8 place-items-center rounded-full bg-[#1a1f1c] text-[11px] font-semibold text-neutral-200">
                            <ConteudoAvatar />
                        </span>
                    </span>
                    <Ficha>Sua conta</Ficha>
                </Link>
                <BotaoPilula rotulo="Sair" onClick={() => void sair()} perigo>
                    <LogOut size={17} strokeWidth={1.75} />
                </BotaoPilula>
            </nav>
        </aside>
    );
};

/** Ficha de vidro fumê com o nome (legível no tema escuro e no claro), para fora da pílula (aparece no hover e no foco do teclado) */
function Ficha({ children }: { children: string }) {
    return (
        <span
            aria-hidden="true"
            className="pointer-events-none absolute left-[calc(100%+18px)] top-1/2 -translate-y-1/2 -translate-x-1 scale-95 whitespace-nowrap rounded-full border border-white/[0.16] bg-[linear-gradient(180deg,rgba(44,50,46,0.82),rgba(16,19,17,0.8))] px-4 py-2 text-[13px] font-medium text-white opacity-0 backdrop-blur-2xl backdrop-saturate-[180%] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-1px_0_rgba(255,255,255,0.05),inset_0_0_14px_rgba(255,255,255,0.04),0_14px_34px_-10px_rgba(0,0,0,0.75),0_2px_6px_rgba(0,0,0,0.35)] transition-all duration-200 ease-out group-hover:translate-x-0 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:scale-100 group-focus-visible:opacity-100"
        >
            {children}
        </span>
    );
}

function BotaoPilula({ rotulo, onClick, perigo = false, children }: { rotulo: string; onClick: () => void; perigo?: boolean; children: ReactNode }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={rotulo}
            className={`group relative grid h-11 w-11 place-items-center rounded-full text-neutral-300 transition-colors cursor-pointer hover:bg-white/[0.1] ${perigo ? 'hover:text-red-300' : 'hover:text-white'}`}
        >
            {children}
            <Ficha>{rotulo}</Ficha>
        </button>
    );
}

interface ItemMenuProps {
    name: string;
    href: string;
    icon: LucideIcon;
    ativo: boolean;
}

function ItemMenu({ name, href, icon: Icone, ativo }: ItemMenuProps) {
    return (
        <li>
            <Link
                to={href}
                data-nav-href={href}
                aria-label={name}
                aria-current={ativo ? 'page' : undefined}
                className={`group relative grid h-11 w-11 place-items-center rounded-full transition-colors ${
                    ativo ? 'text-[#101512]' : 'text-neutral-300 hover:bg-white/[0.1] hover:text-white'
                }`}
            >
                {/* Bolinha clara do ativo, com volume (luz em cima, sombra embaixo); desliza até o novo item */}
                {ativo && (
                    <motion.span
                        layoutId="pilula-ativo"
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-[linear-gradient(180deg,#ffffff,#dfe3df)] shadow-[inset_0_1px_0_rgba(255,255,255,1),inset_0_-1px_2px_rgba(0,0,0,0.12),0_6px_16px_-6px_rgba(0,0,0,0.6)]"
                        transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                    />
                )}
                <Icone size={18} strokeWidth={ativo ? 2 : 1.75} className="relative" />
                <Ficha>{name}</Ficha>
            </Link>
        </li>
    );
}

export default Sidebar;
