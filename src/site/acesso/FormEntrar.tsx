import { useState, type FormEvent } from 'react';
import { BotaoGoogle, BotaoPrincipal, CampoSenha, Campo, Divisor, LinhaErro } from '@/site/acesso/Campos';
import { emailValido } from '@/site/acesso/validacao';
import { ACESSO } from '@/site/textos';

const T = ACESSO.entrar;

/**
 * Login: e-mail + senha ou Google. Sem servidor ainda: ao entrar, chama
 * aoEntrar (que abre o painel). Quando houver backend, a mensagem de erro
 * do login será sempre genérica ("e-mail ou senha incorretos"), para não
 * revelar quais e-mails têm conta.
 */
export default function FormEntrar({ aoEntrar }: { aoEntrar: () => void }) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<'email' | 'senha' | null>(null);
  const [enviando, setEnviando] = useState<null | 'form' | 'google'>(null);

  const enviar = (como: 'form' | 'google') => {
    if (enviando) return;
    setEnviando(como);
    aoEntrar();
  };

  const aoEnviar = (e: FormEvent) => {
    e.preventDefault();
    if (!emailValido(email)) return setErro('email');
    if (!senha) return setErro('senha');
    enviar('form');
  };

  return (
    <>
      <h1 className="text-center text-[28px] font-semibold tracking-[-0.03em] baixa:text-[24px]">{T.titulo}</h1>
      <p className="mt-2 text-center text-[15px] text-white/50 baixa:mt-1 baixa:text-[14px]">{T.subtitulo}</p>

      <div className="mt-7 baixa:mt-5">
        <BotaoGoogle carregando={enviando === 'google'} aoClicar={() => enviar('google')} />
      </div>
      <Divisor />

      <form onSubmit={aoEnviar} noValidate className="flex flex-col gap-3 baixa:gap-2.5">
        <Campo
          rotulo={T.email}
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          maxLength={254}
          value={email}
          invalido={erro === 'email'}
          onChange={(e) => { setEmail(e.target.value); setErro(null); }}
        />
        <CampoSenha
          rotulo={T.senha}
          autoComplete="current-password"
          maxLength={128}
          value={senha}
          invalido={erro === 'senha'}
          onChange={(e) => { setSenha(e.target.value); setErro(null); }}
        />
        <LinhaErro
          direita={<a href="#" className="shrink-0 text-white/45 transition-colors hover:text-white">{T.esqueci}</a>}
        >
          {erro === 'email' ? T.erroEmail : erro === 'senha' ? T.erroSenha : ''}
        </LinhaErro>
        <BotaoPrincipal carregando={enviando === 'form'}>{T.botao}</BotaoPrincipal>
      </form>
    </>
  );
}
