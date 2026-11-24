import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { ROTAS_SITE } from '@/site/rotas';

// Faixa no topo do painel: deixa claro que os dados são de exemplo.
export default function AvisoDemo() {
  const { demo, sair } = useAuth();
  if (!demo) return null;
  return (
    <div role="status" className="-mx-4 -mt-2 mb-4 flex items-center justify-between gap-4 border-b border-line bg-card px-4 py-2 text-[13px] text-fg-muted md:mx-0 md:mb-0 md:mt-2 md:rounded-2xl md:border">
      <p>Demonstração com dados de exemplo.<span className="hidden md:inline"> Nada fica salvo.</span></p>
      <div className="flex shrink-0 items-center gap-4">
        <Link to={ROTAS_SITE.criarConta} className="py-1 font-semibold text-marca hover:underline">Criar conta</Link>
        <button type="button" onClick={() => void sair()} className="cursor-pointer py-1 text-fg hover:underline">Sair</button>
      </div>
    </div>
  );
}
