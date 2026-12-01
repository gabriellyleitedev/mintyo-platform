import { Navigate, useLocation } from 'react-router-dom';

/** Endereço antigo vai para o novo levando a busca junto (?tipo=Entrada continua valendo) */
export default function RedirecionarAntiga({ para }: { para: string }) {
  const { search } = useLocation();
  return <Navigate to={`${para}${search}`} replace />;
}
