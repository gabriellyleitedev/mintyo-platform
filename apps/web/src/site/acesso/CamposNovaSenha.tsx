import { CampoSenha } from '@/site/acesso/Campos';
import { forcaSenha, regrasSenha, SENHA_MAXIMA } from '@/site/acesso/validacao';
import { cn } from '@/site/componentes/cn';
import { ACESSO } from '@/site/textos';

const S = ACESSO.criarConta.senha;
const CORES_FORCA = ['bg-white/10', 'bg-[#ff6b6b]', 'bg-[#f5b942]', 'bg-[#8fdc5a]', 'bg-[#1fba11]'];

interface CamposNovaSenhaProps {
  senha: string;
  confirmar: string;
  /** Nome e e-mail: não podem aparecer na senha */
  pessoais: string[];
  senhaInvalida: boolean;
  confirmarInvalida: boolean;
  aoMudarSenha: (valor: string) => void;
  aoMudarConfirmar: (valor: string) => void;
}

// Senha nova + repetir, com o medidor. Ele só orienta enquanto digita; quem aceita ou recusa a senha é a API.
export default function CamposNovaSenha({ senha, confirmar, pessoais, senhaInvalida, confirmarInvalida, aoMudarSenha, aoMudarConfirmar }: CamposNovaSenhaProps) {
  const forca = forcaSenha(senha, pessoais);
  const falta = regrasSenha(senha, pessoais).find((r) => !r.ok);
  return (
    <div className="mt-5 flex flex-col gap-2.5 baixa:mt-4">
      <CampoSenha rotulo={S.senha} autoComplete="new-password" maxLength={SENHA_MAXIMA} value={senha} invalido={senhaInvalida} onChange={(e) => aoMudarSenha(e.target.value)} />
      {/* força + o que falta (altura fixa: nada pula enquanto digita) */}
      <div className="h-9" aria-live="polite">
        <div className="flex gap-1" aria-hidden>
          {[1, 2, 3, 4].map((n) => (
            <span key={n} className={cn('h-1 flex-1 rounded-full transition-colors duration-300', forca >= n ? CORES_FORCA[forca] : 'bg-white/10')} />
          ))}
        </div>
        <p className={cn('mt-2 text-[12px]', senha && !falta ? 'text-[#5fe04f]' : 'text-white/50')}>
          {!senha ? S.dica : falta ? S.regras[falta.id] : S.forca[forca]}
        </p>
      </div>
      <CampoSenha rotulo={S.confirmar} autoComplete="new-password" maxLength={SENHA_MAXIMA} value={confirmar} invalido={confirmarInvalida} onChange={(e) => aoMudarConfirmar(e.target.value)} />
    </div>
  );
}
