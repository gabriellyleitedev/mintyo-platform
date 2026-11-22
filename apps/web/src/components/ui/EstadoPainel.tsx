import { useEffect, useState } from 'react';
import { Loader2, WifiOff } from 'lucide-react';

export function Carregando({ texto = 'Carregando seus dados...' }: { texto?: string }) {
  const [demorando, setDemorando] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setDemorando(true), 4000);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div role="status" className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-fg-muted">
      <Loader2 aria-hidden="true" className="h-6 w-6 animate-spin" />
      <p className="text-sm">{texto}</p>
      {/* A API grátis dorme sem uso: deixa claro que a demora é do servidor, não da internet */}
      {demorando && <p className="max-w-xs text-center text-xs text-fg-subtle">O servidor está ligando. Na primeira visita pode levar até 1 minuto.</p>}
    </div>
  );
}

interface SemConexaoProps {
  mensagem: string;
  aoTentarDeNovo: () => void;
}

export function SemConexao({ mensagem, aoTentarDeNovo }: SemConexaoProps) {
  return (
    <div role="alert" className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <WifiOff aria-hidden="true" className="h-7 w-7 text-fg-muted" />
      <div className="space-y-1">
        <p className="font-medium text-fg">Não foi possível carregar seus dados</p>
        <p className="max-w-sm text-sm text-fg-muted">{mensagem}</p>
      </div>
      <button
        type="button"
        onClick={aoTentarDeNovo}
        className="h-10 rounded-full border border-line bg-card px-5 text-sm text-fg transition-colors hover:bg-fg/[0.06]"
      >
        Tentar de novo
      </button>
    </div>
  );
}
