import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import MobileDock from './MobileDock';
import BuscaInteligente from '@/components/ui/BuscaInteligente';
import { useLancamentos } from '@/context/LancamentosContext';
import AvisoDemo from '@/demo/AvisoDemo';
import { Carregando, SemConexao } from '@/components/ui/EstadoPainel';
import type { ContextoLayout } from './contextoLayout';
import Revoada from './Revoada';
import { useAssistente } from '@/features/assistente/AssistenteContext';
import { origensDoMenuLateral, type OrigemBolinha } from './contasRevoada';


const Layout = () => {
  const { lancamentos, carregando, erro, recarregar } = useLancamentos();
  // Assistente ligado: linha verde em volta do card do painel
  const assistenteLigado = useAssistente().modo !== 'parado';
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
      {/* MENU: pílula de vidro flutuante (some no modo foco) */}
      <Sidebar onOpenSearch={() => setIsSearchOpen(true)} oculta={modoFoco} />

      <main className="flex-1 min-w-0 transition-all duration-500 flex flex-col h-screen p-0 relative">
        {/* O PAINEL COM A BORDA QUE VOCÊ QUERIA */}
        <div className={`
          flex-1 bg-surface bg-painel
          rounded-none border-none
          md:my-3 md:mr-3 md:ml-0 md:rounded-[2.5rem] md:border md:border-line md:shadow-2xl
          overflow-y-auto overflow-x-hidden
          relative transition-[border-color,box-shadow] duration-500
          ${assistenteLigado ? 'md:!border-[#8ccf1d]/70 md:shadow-[0_0_0_1px_rgba(140,207,29,0.35),0_0_40px_rgba(140,207,29,0.25)]' : ''}
        `}>
          {/* Espaçamento interno do conteúdo (pb maior no mobile para não ficar atrás da dock) */}
          {/* overflow-x-clip: animações que deslizam de lado não podem criar
              rolagem horizontal (a página "entortava" uns pixels para a esquerda) */}
          {/* O corte (overflow-x-clip) fica na borda do painel; o limite de largura fica dentro. Assim as
              luzes desfocadas das páginas esfumam até a borda em vez de serem cortadas numa linha reta */}
          <div className="px-4 md:px-8 xl:px-10 pt-2 pb-28 md:pb-8 overflow-x-clip">
          <div className="mx-auto w-full max-w-[1120px]">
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