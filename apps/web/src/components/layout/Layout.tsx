import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Sidebar from './Sidebar';
import MobileDock from './MobileDock';
import BuscaInteligente from '@/components/ui/BuscaInteligente';
import { useLancamentos } from '@/context/LancamentosContext';
import AvisoDemo from '@/demo/AvisoDemo';
import { Carregando, SemConexao } from '@/components/ui/EstadoPainel';
import type { ContextoLayout } from './contextoLayout';
import { useMidia } from '@/utils/useCelular';
import Revoada from './Revoada';
import { useAssistente } from '@/features/assistente/AssistenteContext';
import { origensDoMenuLateral, type OrigemBolinha } from './contasRevoada';

// Tablet: iPad em pé (768–1023px) ou qualquer tela de toque com sidebar.
// Ali a sidebar fica recolhida e, ao abrir, flutua por cima com o resto desfocado.
const MEDIA_TABLET = '(min-width: 768px) and (max-width: 1023px), (min-width: 768px) and (pointer: coarse)';
// Começa recolhida no tablet e em notebooks pequenos (até 1279px)
const MEDIA_SIDEBAR_RECOLHIDA = `(min-width: 768px) and (max-width: 1279px), ${MEDIA_TABLET.split(', ')[1]}`;

const Layout = () => {
  const { lancamentos, carregando, erro, recarregar } = useLancamentos();
  // Assistente ligado: linha verde em volta do card do painel
  const assistenteLigado = useAssistente().modo !== 'parado';
  // No tablet e em notebooks pequenos a sidebar começa recolhida para
  // sobrar espaço ao conteúdo; o usuário ainda pode expandi-la.
  const [isCollapsed, setIsCollapsed] = useState(() => window.matchMedia(MEDIA_SIDEBAR_RECOLHIDA).matches);

  useEffect(() => {
    const media = window.matchMedia(MEDIA_SIDEBAR_RECOLHIDA);
    const aoMudar = (e: MediaQueryListEvent) => setIsCollapsed(e.matches);
    media.addEventListener('change', aoMudar);
    return () => media.removeEventListener('change', aoMudar);
  }, []);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  // Modo foco: a página pede para a sidebar sair e o menu subir para o cabeçalho
  const [modoFoco, setModoFoco] = useState(false);
  const modoFocoRef = useRef(false);
  // Ao entrar no modo foco, os ícones do menu viram bolinhas e voam até a pílula do cabeçalho
  const [revoada, setRevoada] = useState<OrigemBolinha[] | null>(null);
  const mudarModoFoco = useCallback((ativo: boolean) => {
    if (ativo && !modoFocoRef.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const origens = origensDoMenuLateral();
      if (origens.length > 0) setRevoada(origens);
    }
    modoFocoRef.current = ativo;
    setModoFoco(ativo);
  }, []);
  const encerrarRevoada = useCallback(() => setRevoada(null), []);
  const navigate = useNavigate();
  const tablet = useMidia(MEDIA_TABLET);
  const sidebarSobreposta = tablet && !isCollapsed;

  // No tablet, escolher uma tela no menu já fecha a sidebar
  const { pathname } = useLocation();
  const [rotaAnterior, setRotaAnterior] = useState(pathname);
  if (rotaAnterior !== pathname) {
    setRotaAnterior(pathname);
    if (tablet) setIsCollapsed(true);
  }

  // Esc fecha a sidebar sobreposta
  useEffect(() => {
    if (!sidebarSobreposta) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setIsCollapsed(true); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sidebarSobreposta]);

  // Atalho CTRL+K ou CMD+K
  useEffect(() => {
    const handleK = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleK);
    return () => window.removeEventListener('keydown', handleK);
  }, []);

  const contextoLayout = useMemo(
    (): ContextoLayout => ({ abrirBusca: () => setIsSearchOpen(true), modoFoco, setModoFoco: mudarModoFoco, bolinhasVoando: revoada !== null }),
    [modoFoco, mudarModoFoco, revoada],
  );


  return (
    <div className="flex h-screen w-full overflow-hidden bg-canvas">
      {/* SIDEBAR COM GATILHO DE BUSCA */}
      {/* Tablet: a sidebar flutua; este espaço guarda a largura dela recolhida */}
      {tablet && !modoFoco && <div aria-hidden="true" className="hidden md:block w-[76px] shrink-0" />}
      <Sidebar 
        isCollapsed={isCollapsed} 
        setIsCollapsed={setIsCollapsed} 
        onOpenSearch={() => setIsSearchOpen(true)}
        flutuante={tablet}
        oculta={modoFoco}
      />

      {/* Tablet com a sidebar aberta: o resto desfoca para dar foco ao menu; tocar fora fecha */}
      <AnimatePresence>
        {sidebarSobreposta && !modoFoco && (
          <motion.div
            aria-hidden="true"
            onClick={() => setIsCollapsed(true)}
            className="hidden md:block fixed inset-0 z-[65] bg-black/30 backdrop-blur-md cursor-pointer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          />
        )}
      </AnimatePresence>

      <main className="flex-1 min-w-0 transition-all duration-500 flex flex-col h-screen p-0 relative">
        {/* O PAINEL COM A BORDA QUE VOCÊ QUERIA */}
        <div className={`
          flex-1 bg-surface bg-painel 
          rounded-none border-none
          md:m-3 md:rounded-[2.5rem] md:border md:border-line md:shadow-2xl
          overflow-y-auto overflow-x-hidden
          relative transition-[border-color,box-shadow] duration-500
          ${assistenteLigado ? 'md:!border-[#1fba11]/70 md:shadow-[0_0_0_1px_rgba(31,186,17,0.35),0_0_40px_rgba(31,186,17,0.25)]' : ''}
        `}>
          {/* Espaçamento interno do conteúdo (pb maior no mobile para não ficar atrás da dock) */}
          {/* overflow-x-clip: animações que deslizam de lado não podem criar
              rolagem horizontal (a página "entortava" uns pixels para a esquerda) */}
          <div className="px-4 md:px-8 xl:px-10 pt-2 pb-28 md:pb-8 overflow-x-clip">
            <AvisoDemo />
            {erro && !lancamentos.length ? (
              <SemConexao mensagem={erro.message} aoTentarDeNovo={recarregar} />
            ) : carregando ? (
              <Carregando />
            ) : (
              <Outlet context={contextoLayout} />
            )}
          </div>
        </div>

        {/* DOCK PARA MOBILE */}
        <MobileDock onOpenSearch={() => setIsSearchOpen(true)}/>
      </main>

      {revoada && <Revoada origens={revoada} aoTerminar={encerrarRevoada} />}

      {/* MODAL DE BUSCA */}
      <BuscaInteligente 
        isOpen={isSearchOpen} 
        onClose={() => setIsSearchOpen(false)} 
        navigate={navigate}
        lancamentos={lancamentos}
      />
    </div>
  );
};

export default Layout;