import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { Carregando } from '@/components/ui/EstadoPainel';
import { ROUTES } from '@/constants/navigation';
import { useAuth } from '@/context/AuthContext';

// Rota /demo: liga a demonstração e abre o painel.
export default function AbrirDemo() {
  const { demo, iniciarDemo } = useAuth();
  useEffect(iniciarDemo, [iniciarDemo]);
  return demo ? <Navigate to={ROUTES.visaoGeral} replace /> : <Carregando texto="Abrindo a demonstração..." />;
}
