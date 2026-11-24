import { useState, type FormEvent } from 'react';
import { pedirNovaSenha, redefinirSenha } from '@/api/auth';
import { ApiError } from '@/api/client';
import { BotaoPrincipal, BotaoSecundario, Campo, LinhaErro } from '@/site/acesso/Campos';
import CamposNovaSenha from '@/site/acesso/CamposNovaSenha';
import PassoCodigo from '@/site/acesso/PassoCodigo';
import { emailValido, normalizarEmail, regrasSenha } from '@/site/acesso/validacao';
import { ACESSO } from '@/site/textos';

const T = ACESSO.esqueci;
const S = ACESSO.criarConta.senha;

interface EsqueciSenhaProps {
  emailInicial: string;
  aoVoltar: () => void;
  aoTrocar: (email: string) => void;
}

// Esqueci a senha: e-mail (a API manda o código), senha nova e código. A API só troca a senha com o código certo.
export default function EsqueciSenha({ emailInicial, aoVoltar, aoTrocar }: EsqueciSenhaProps) {
  const [etapa, setEtapa] = useState<'email' | 'senha' | 'codigo'>('email');
  const [email, setEmail] = useState(emailInicial);
  const [senha, setSenha] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const enviarEmail = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    if (!emailValido(email)) return setErro(ACESSO.entrar.erroEmail);
    setEnviando(true);
    try {
      await pedirNovaSenha(normalizarEmail(email));
      setErro('');
      setEtapa('senha');
    } catch (falha) {
      setErro(falha instanceof ApiError ? falha.message : 'Algo deu errado. Tente de novo.');
    } finally {
      setEnviando(false);
    }
  };

  const enviarSenha = (e: FormEvent) => {
    e.preventDefault();
    const falta = regrasSenha(senha, [email]).find((r) => !r.ok);
    if (falta) return setErro(S.regras[falta.id]);
    if (confirmar !== senha) return setErro(S.erros.confirmar);
    setErro('');
    setEtapa('codigo');
  };

  if (etapa === 'codigo') {
    return (
      <PassoCodigo
        email={email}
        {...T.codigo}
        aoConfirmar={async (codigo) => {
          await redefinirSenha(normalizarEmail(email), codigo, senha);
          aoTrocar(normalizarEmail(email));
        }}
        aoReenviar={() => pedirNovaSenha(normalizarEmail(email))}
        aoVoltar={() => setEtapa('senha')}
      />
    );
  }

  const noEmail = etapa === 'email';
  return (
    <form onSubmit={(e) => (noEmail ? void enviarEmail(e) : enviarSenha(e))} noValidate>
      <h1 className="text-[26px] font-semibold tracking-[-0.03em] baixa:text-[22px]">{T[etapa].titulo}</h1>
      <p className="mt-1.5 text-[14px] text-white/50">{T[etapa].subtitulo}</p>
      {noEmail ? (
        <div className="mt-5 baixa:mt-4">
          <Campo
            rotulo={ACESSO.entrar.email}
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            maxLength={254}
            value={email}
            invalido={Boolean(erro)}
            onChange={(e) => { setEmail(e.target.value); setErro(''); }}
          />
        </div>
      ) : (
        <>
          <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
          <CamposNovaSenha
            senha={senha}
            confirmar={confirmar}
            pessoais={[email]}
            senhaInvalida={Boolean(erro) && erro !== S.erros.confirmar}
            confirmarInvalida={erro === S.erros.confirmar}
            aoMudarSenha={(v) => { setSenha(v); setErro(''); }}
            aoMudarConfirmar={(v) => { setConfirmar(v); setErro(''); }}
          />
        </>
      )}
      <div className="mt-2"><LinhaErro>{erro}</LinhaErro></div>
      <div className="mt-2 flex gap-2.5">
        <BotaoSecundario aoClicar={noEmail ? aoVoltar : () => { setErro(''); setEtapa('email'); }}>{ACESSO.criarConta.voltar}</BotaoSecundario>
        <BotaoPrincipal carregando={enviando}>{ACESSO.criarConta.continuar}</BotaoPrincipal>
      </div>
    </form>
  );
}
