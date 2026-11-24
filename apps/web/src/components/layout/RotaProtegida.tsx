import { useEffect, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Carregando, SemConexao } from '@/components/ui/EstadoPainel';
import { useAuth } from '@/context/AuthContext';
import { ROTAS_SITE } from '@/site/rotas';

// O painel só abre com sessão; sem ela, vai para o login e volta para a mesma tela depois.
export default function RotaProtegida({ children }: { children: ReactNode }) {
  const { estado, verificar } = useAuth();
  const { pathname } = useLocation();

  useEffect(verificar, [verificar]);

  if (estado === 'dentro') return children;
  if (estado === 'fora') return <Navigate to={ROTAS_SITE.entrar} replace state={{ voltarPara: pathname }} />;
  if (estado === 'erro') return <SemConexao mensagem="O servidor não respondeu. Tente de novo em instantes." aoTentarDeNovo={verificar} />;
  return <Carregando texto="Abrindo o seu painel..." />;
}
