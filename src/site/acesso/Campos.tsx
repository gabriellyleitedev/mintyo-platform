import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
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
          invalido ? 'border-[#ff6b6b]/60' : 'border-white/10 focus:border-[#1fba11]/70',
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
        'flex w-full items-center justify-center rounded-xl bg-[#1fba11] text-[15px] font-bold text-[#041a02] shadow-[0_8px_30px_-8px_rgb(31_186_17/0.7)] transition-[transform,background-color] duration-200 hover:bg-[#2ad81a] active:scale-[0.98] disabled:opacity-80',
        className
      )}
    >
      {carregando ? <Loader2 className="h-5 w-5 animate-spin" /> : children}
    </button>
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

export function BotaoGoogle({ carregando, aoClicar }: { carregando: boolean; aoClicar: () => void }) {
  return (
    <button
      type="button"
      onClick={aoClicar}
      className={cn(ALTURA, 'flex w-full items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] text-[15px] font-medium text-white/90 transition-colors duration-200 hover:bg-white/[0.08]')}
    >
      {carregando ? <Loader2 className="h-4 w-4 animate-spin" /> : <IconeGoogle />}
      {ACESSO.google}
    </button>
  );
}

export function Divisor() {
  return (
    <div className="my-5 flex items-center gap-4 text-[13px] text-white/35 baixa:my-4">
      <span className="h-px flex-1 bg-white/10" />
      {ACESSO.ou}
      <span className="h-px flex-1 bg-white/10" />
    </div>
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

function IconeGoogle() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-[18px] w-[18px]">
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.63h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.8z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.72-4.95H1.27v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.29v-3.1H1.27a12 12 0 0 0 0 10.78l4.01-3.1z" />
      <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.27 6.61l4.01 3.1C6.22 6.86 8.87 4.75 12 4.75z" />
    </svg>
  );
}
