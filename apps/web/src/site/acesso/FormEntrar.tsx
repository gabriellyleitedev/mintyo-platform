import { useState, type FormEvent } from 'react';
import { destravarLogin, reenviarCodigo, reenviarDestrave } from '@/api/auth';
import { ApiError } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { BotaoPrincipal, CampoSenha, Campo, LinhaErro } from '@/site/acesso/Campos';
import EsqueciSenha from '@/site/acesso/EsqueciSenha';
import PassoCodigo from '@/site/acesso/PassoCodigo';
import { emailValido, normalizarEmail } from '@/site/acesso/validacao';
import { ACESSO } from '@/site/textos';

const T = ACESSO.entrar;

type Etapa = 'senha' | 'confirmar' | 'destravar' | 'esqueci';

// Login: e-mail e senha; se a API pedir, confirma o e-mail ou destrava o login com o código.
export default function FormEntrar({ aoEntrar }: { aoEntrar: () => void }) {
  const { entrar, confirmarEmail } = useAuth();
  const [etapa, setEtapa] = useState<Etapa>('senha');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(false);

  const aoEnviar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    if (!emailValido(email)) return setErro(T.erroEmail);
    if (!senha) return setErro(T.erroSenha);

    setEnviando(true);
    setAviso('');
    try {
      await entrar(normalizarEmail(email), senha);
      aoEntrar();
    } catch (falha) {
      setEnviando(false);
      // A confirmação do e-mail ainda usa a senha digitada; nos outros erros ela é apagada
      if (falha instanceof ApiError && falha.status === 403) {
        void reenviarCodigo(normalizarEmail(email)).catch(() => undefined);
        return setEtapa('confirmar');
      }
      setSenha('');
      if (falha instanceof ApiError && falha.status === 423) return setEtapa('destravar');
      setErro(falha instanceof ApiError ? falha.message : 'Algo deu errado. Tente de novo.');
    }
  };

  const voltarParaSenha = (mensagem = '') => {
    setEtapa('senha');
    setSenha('');
    setErro('');
    setAviso(mensagem);
  };

  if (etapa === 'confirmar') {
    return (
      <PassoCodigo
        email={email}
        {...T.confirmar}
        aoConfirmar={async (codigo) => {
          await confirmarEmail(normalizarEmail(email), codigo, senha);
          aoEntrar();
        }}
        aoReenviar={() => reenviarCodigo(normalizarEmail(email))}
        aoVoltar={() => voltarParaSenha()}
      />
    );
  }

  if (etapa === 'destravar') {
    return (
      <PassoCodigo
        email={email}
        {...T.destravar}
        aoConfirmar={async (codigo) => {
          await destravarLogin(normalizarEmail(email), codigo);
          voltarParaSenha(T.destravado);
        }}
        aoReenviar={() => reenviarDestrave(normalizarEmail(email))}
        aoVoltar={() => voltarParaSenha()}
      />
    );
  }

  if (etapa === 'esqueci') {
    return (
      <EsqueciSenha
        emailInicial={email}
        aoVoltar={() => voltarParaSenha()}
        aoTrocar={(comEmail) => {
          setEmail(comEmail);
          voltarParaSenha(ACESSO.esqueci.trocada);
        }}
      />
    );
  }

  return (
    <>
      <h1 className="text-center text-[28px] font-semibold tracking-[-0.03em] baixa:text-[24px]">{T.titulo}</h1>
      <p className="mt-2 text-center text-[15px] text-white/50 baixa:mt-1 baixa:text-[14px]">{T.subtitulo}</p>

      <form onSubmit={(e) => void aoEnviar(e)} noValidate className="mt-7 flex flex-col gap-3 baixa:mt-5 baixa:gap-2.5">
        <Campo
          rotulo={T.email}
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          maxLength={254}
          value={email}
          invalido={erro === T.erroEmail}
          onChange={(e) => { setEmail(e.target.value); setErro(''); }}
        />
        <CampoSenha
          rotulo={T.senha}
          autoComplete="current-password"
          maxLength={128}
          value={senha}
          invalido={Boolean(erro) && erro !== T.erroEmail}
          onChange={(e) => { setSenha(e.target.value); setErro(''); }}
        />
        {aviso && !erro ? <p role="status" className="min-h-5 text-[13px] text-[#a3e635]">{aviso}</p> : <LinhaErro>{erro}</LinhaErro>}
        <BotaoPrincipal carregando={enviando}>{T.botao}</BotaoPrincipal>
        <button type="button" onClick={() => { setErro(''); setEtapa('esqueci'); }} className="mx-auto py-1 text-[14px] text-white/60 transition-colors hover:text-white">
          {ACESSO.esqueci.link}
        </button>
      </form>
    </>
  );
}
