import { jaInstalada } from '@/utils/instalacao';
import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom'
import { Toaster, type DefaultToastOptions } from "react-hot-toast";
import { Analytics } from '@vercel/analytics/react';
import Layout from '@/components/layout/Layout'
import Hoje from '@/pages/Hoje'
import Lancamento from '@/pages/Lancamento'
import Contas from '@/pages/Contas'
import EvolucaoSaldo from '@/pages/EvolucaoSaldo'
import FluxoProjetado from '@/pages/FluxoProjetado'
import Resultado from '@/pages/Resultado'
import Configuracoes from '@/pages/Configuracoes'
import AbrirDemo from '@/demo/AbrirDemo';
import RotaProtegida from '@/components/layout/RotaProtegida';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { PreferenciasProvider } from '@/context/PreferenciasContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { LancamentosProvider } from '@/context/LancamentosContext';
import { VisaoProvider } from '@/context/VisaoContext';
import { NotificationProvider } from '@/context/NotificationContext';
import { AssistenteProvider } from '@/features/assistente/AssistenteContext';
import ChatAssistente from '@/features/assistente/ChatAssistente';
import Presenca from '@/features/assistente/Presenca';
import Imersivo from '@/features/assistente/Imersivo';
import { ROTAS_ANTIGAS, ROUTES } from '@/constants/navigation';
import RedirecionarAntiga from '@/components/layout/RedirecionarAntiga';
import { CADASTRO_ABERTO } from '@/site/cadastro';
import { ROTAS_SITE } from '@/site/rotas';

const Inicio = lazy(() => import('@/site/paginas/Inicio'));
const Acesso = lazy(() => import('@/site/paginas/Acesso'));

const Documento = lazy(() => import('@/site/paginas/Documento'));

const fundoCarregando = <div className="min-h-svh bg-[#0b0e0c]" />;

const toastOptions: DefaultToastOptions = {
  style: {
    background: "#161616",
    color: "#e5e5e5",
    border: "1px solid rgba(255,255,255,0.05)",
    backdropFilter: "blur(10px)",
    borderRadius: "12px",
    padding: "12px 20px",
    fontWeight: 500
  },
  duration: 4000
};

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Rotas />
      </AuthProvider>

      <Analytics />

      <Toaster position="top-center" toastOptions={toastOptions} />
    </ThemeProvider>
  );
}

function Rotas() {
  const { usuario } = useAuth();
  return (
    <PreferenciasProvider key={usuario?.id ?? 'sem-sessao'}>
      <NotificationProvider>
        <Routes>
          <Route path={ROTAS_SITE.inicio} element={usuario || jaInstalada() ? <Navigate to={ROUTES.visaoGeral} replace /> : <Suspense fallback={fundoCarregando}><Inicio /></Suspense>} />
          <Route path={ROTAS_SITE.entrar} element={<Suspense fallback={fundoCarregando}><Acesso modo="entrar" /></Suspense>} />
          <Route path={ROTAS_SITE.criarConta} element={CADASTRO_ABERTO ? <Suspense fallback={fundoCarregando}><Acesso modo="criarConta" /></Suspense> : <Navigate to={ROTAS_SITE.entrar} replace />} />

          <Route path={ROTAS_SITE.termos} element={<Suspense fallback={fundoCarregando}><Documento id="termos" /></Suspense>} />
          <Route path={ROTAS_SITE.privacidade} element={<Suspense fallback={fundoCarregando}><Documento id="privacidade" /></Suspense>} />
          <Route path={ROTAS_SITE.demo} element={<AbrirDemo />} />

          <Route element={<RotaProtegida><VisaoProvider><LancamentosProvider><AssistenteProvider><Layout /><Presenca /><Imersivo /><ChatAssistente /></AssistenteProvider></LancamentosProvider></VisaoProvider></RotaProtegida>}>
            <Route path={ROUTES.visaoGeral} element={<Hoje />} />
            <Route path={ROUTES.lancamento} element={<Lancamento />} />
            <Route path={ROUTES.contas} element={<Contas />} />
            <Route path={ROUTES.evolucaoSaldo} element={<EvolucaoSaldo />} />

            <Route path={ROUTES.resultado} element={<Resultado />} />

            <Route path={ROUTES.fluxoProjetado} element={<FluxoProjetado />} />
            <Route path={ROUTES.configuracoes} element={<Configuracoes />} />

            {Object.entries(ROTAS_ANTIGAS).map(([antiga, nova]) => <Route key={antiga} path={antiga} element={<RedirecionarAntiga para={nova} />} />)}
            <Route path="*" element={<Navigate to={ROUTES.visaoGeral} replace />} />
          </Route>
        </Routes>
      </NotificationProvider>
    </PreferenciasProvider>
  );
}

export default App;
