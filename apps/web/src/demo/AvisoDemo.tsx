import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { ROTAS_SITE } from '@/site/rotas';
import { CADASTRO_ABERTO } from '@/site/cadastro';
import { cn } from '@/site/componentes/cn';

export default function AvisoDemo({ noMenu = false }: { noMenu?: boolean }) {
  const { demo, sair } = useAuth();
  if (!demo) return null;
  return (
    <div
      role="status"
      title="Demonstração com dados de exemplo. Nada fica salvo."
      className={cn(
        'flex shrink-0 items-center gap-2 text-[12px]',
        noMenu ? 'justify-between px-3 py-2' : 'h-8 rounded-full border border-marca/30 bg-marca/10 px-3'
      )}
    >
      <span className="font-semibold text-marca">{noMenu ? 'Demonstração' : 'Demo'}</span>
      <span className={cn('items-center gap-3', noMenu ? 'flex' : 'hidden xl:flex')}>
        {CADASTRO_ABERTO && <Link to={ROTAS_SITE.criarConta} className="text-fg hover:underline">Criar conta</Link>}
        <button type="button" onClick={() => void sair()} className="cursor-pointer text-fg-muted hover:text-fg hover:underline">Sair</button>
      </span>
    </div>
  );
}
