import { useEffect, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { cn } from '@/site/componentes/cn';
import { ACESSO } from '@/site/textos';

// Peças das telas de acesso. Altura 48px (44px em telas baixas) para todos os
// campos e botões: tudo alinha e o dedo acerta no celular.
const ALTURA = 'h-12 baixa:h-11';

interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
  rotulo: string;
  invalido?: boolean;
  /** algo à direita, dentro do campo (ex.: olho da senha) */
  direita?: ReactNode;
}

/** Campo com o rótulo dentro (o leitor de tela lê o aria-label) */
export function Campo({ rotulo, invalido, direita, className, ...resto }: CampoProps) {
  return (
    <div className={cn('relative min-w-0', className)}>
      <input
        {...resto}
        aria-label={rotulo}
        aria-invalid={invalido || undefined}
        placeholder={rotulo}
        className={cn(
          ALTURA,
          'w-full min-w-0 rounded-xl border bg-black/40 px-4 text-[15px] text-white outline-none transition-colors duration-200 placeholder:text-white/35',
          invalido ? 'border-[#ff6b6b]/60' : 'border-white/10 focus:border-[#8ccf1d]/70',
          direita ? 'pr-12' : undefined
        )}
      />
      {direita && <div className="absolute right-1.5 top-1/2 -translate-y-1/2">{direita}</div>}
    </div>
  );
}

/** Campo de senha com o olho para mostrar/esconder */
export function CampoSenha(props: Omit<CampoProps, 'type' | 'direita'>) {
  const [ver, setVer] = useState(false);
  return (
    <Campo
      {...props}
      type={ver ? 'text' : 'password'}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      direita={
        <button
          type="button"
          onClick={() => setVer((v) => !v)}
          aria-label={ver ? ACESSO.esconderSenha : ACESSO.mostrarSenha}
          className="grid h-9 w-9 place-items-center rounded-lg text-white/40 transition-colors hover:text-white"
        >
          {ver ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
        </button>
      }
    />
  );
}

/** Botão verde principal (o mesmo "Comece agora" do site) */
export function BotaoPrincipal({ children, carregando, className }: { children: ReactNode; carregando?: boolean; className?: string }) {
  return (
    <button
      type="submit"
      disabled={carregando}
      className={cn(
        ALTURA,
        'flex w-full items-center justify-center rounded-xl bg-[#8ccf1d] text-[15px] font-bold text-[#041a02] shadow-[0_8px_30px_-8px_rgb(140_207_29/0.7)] transition-[transform,background-color] duration-200 hover:bg-[#a3e635] active:scale-[0.98] disabled:opacity-80',
        className
      )}
    >
      {carregando ? <Carregando /> : children}
    </button>
  );
}

// Depois de alguns segundos, avisa que a demora é do servidor (a API grátis dorme sem uso), não da internet da pessoa
function Carregando() {
  const [demorando, setDemorando] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setDemorando(true), 4000);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <span role="status" className="flex items-center gap-2 text-[14px]">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
      {demorando && ACESSO.servidorLigando}
    </span>
  );
}

/** Botão discreto (Voltar) */
export function BotaoSecundario({ children, aoClicar }: { children: ReactNode; aoClicar: () => void }) {
  return (
    <button
      type="button"
      onClick={aoClicar}
      className={cn(ALTURA, 'shrink-0 rounded-xl border border-white/10 px-5 text-[15px] font-medium text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white')}
    >
      {children}
    </button>
  );
}

/** Linha de erro com altura fixa: o aviso aparece sem empurrar a tela */
export function LinhaErro({ children, direita }: { children?: string; direita?: ReactNode }) {
  return (
    <div className="flex min-h-5 items-center justify-between gap-4 text-[13px]">
      <p role="alert" className="text-[#ff8a8a]">{children}</p>
      {direita}
    </div>
  );
}
