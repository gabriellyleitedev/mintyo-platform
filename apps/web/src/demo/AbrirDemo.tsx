import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { Carregando } from '@/components/ui/EstadoPainel';
import { ROUTES } from '@/constants/navigation';
import { useAuth } from '@/context/AuthContext';
import { esquecerTour } from '@/features/tour/passos';
import { SESSAO_DEMO } from './demo';

export default function AbrirDemo() {
  const { demo, iniciarDemo } = useAuth();
  useEffect(() => {
    esquecerTour(SESSAO_DEMO.user.id);
    iniciarDemo();
  }, [iniciarDemo]);
  return demo ? <Navigate to={ROUTES.visaoGeral} replace /> : <Carregando texto="Abrindo a demonstração..." />;
}
