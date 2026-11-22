import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cadastrar, reenviarCodigo } from '@/api/auth';
import { ApiError } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { BotaoPrincipal, BotaoSecundario, Campo, CampoSenha, LinhaErro } from '@/site/acesso/Campos';
import PassoCodigo from '@/site/acesso/PassoCodigo';
import { emailValido, forcaSenha, nomeValido, normalizarEmail, regrasSenha, SENHA_MAXIMA } from '@/site/acesso/validacao';
import { cn } from '@/site/componentes/cn';
import { ACESSO } from '@/site/textos';

const T = ACESSO.criarConta;

type Passo = 0 | 1 | 2;
interface Dados { nome: string; sobrenome: string; email: string }

// Cadastro em 3 passos: dados, senha (a conta é criada aqui) e código de confirmação do e-mail.
export default function FormCriarConta({ aoCriar }: { aoCriar: () => void }) {
  const { confirmarEmail } = useAuth();
  const [passo, setPasso] = useState<Passo>(0);
  const [dados, setDados] = useState<Dados>({ nome: '', sobrenome: '', email: '' });

  return (
    <>
      <Etapas passo={passo} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={passo}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
        >
          {passo === 0 && <PassoDados inicial={dados} aoContinuar={(d) => { setDados(d); setPasso(1); }} />}
          {passo === 1 && <PassoSenha dados={dados} aoVoltar={() => setPasso(0)} aoContinuar={() => setPasso(2)} />}
          {passo === 2 && (
            <PassoCodigo
              email={dados.email}
              {...T.codigo}
              aoConfirmar={async (codigo) => {
                await confirmarEmail(dados.email, codigo);
                aoCriar();
              }}
              aoReenviar={() => reenviarCodigo(dados.email)}
              aoVoltar={() => setPasso(0)}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </>
  );
}

// Três tracinhos: quanto do cadastro já foi
function Etapas({ passo }: { passo: Passo }) {
  return (
    <div className="mb-6 baixa:mb-4" role="progressbar" aria-valuemin={1} aria-valuemax={3} aria-valuenow={passo + 1} aria-label="Etapas do cadastro">
      <div className="flex gap-1.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
            <motion.span
              className="block h-full rounded-full bg-[#1fba11]"
              initial={false}
              animate={{ width: i <= passo ? '100%' : '0%' }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
            />
          </span>
        ))}
      </div>
    </div>
  );
}

function Cabeca({ titulo, subtitulo }: { titulo: string; subtitulo: string }) {
  return (
    <>
      <h1 className="text-[26px] font-semibold tracking-[-0.03em] baixa:text-[22px]">{titulo}</h1>
      <p className="mt-1.5 text-[14px] text-white/50">{subtitulo}</p>
    </>
  );
}

// ---------- 1. Seus dados ----------

type CampoDados = keyof Dados;
const ORDEM: CampoDados[] = ['nome', 'sobrenome', 'email'];
const VALIDA: Record<CampoDados, (v: string) => boolean> = { nome: nomeValido, sobrenome: nomeValido, email: emailValido };

function PassoDados({ inicial, aoContinuar }: { inicial: Dados; aoContinuar: (d: Dados) => void }) {
  const [d, setD] = useState(inicial);
  const [erro, setErro] = useState<CampoDados | null>(null);
  const D = T.dados;

  const mudar = (campo: CampoDados, valor: string) => {
    setD((atual) => ({ ...atual, [campo]: valor }));
    if (erro === campo) setErro(null);
  };

  const aoEnviar = (e: FormEvent) => {
    e.preventDefault();
    const errado = ORDEM.find((c) => !VALIDA[c](d[c]));
    if (errado) return setErro(errado);
    aoContinuar({ nome: d.nome.trim(), sobrenome: d.sobrenome.trim(), email: normalizarEmail(d.email) });
  };

  return (
    <form onSubmit={aoEnviar} noValidate>
      <Cabeca titulo={D.titulo} subtitulo={D.subtitulo} />
      <div className="mt-5 grid grid-cols-2 gap-2.5 baixa:mt-4">
        <Campo rotulo={D.nome} autoComplete="given-name" maxLength={60} value={d.nome} invalido={erro === 'nome'} onChange={(e) => mudar('nome', e.target.value)} />
        <Campo rotulo={D.sobrenome} autoComplete="family-name" maxLength={60} value={d.sobrenome} invalido={erro === 'sobrenome'} onChange={(e) => mudar('sobrenome', e.target.value)} />
        <Campo
          className="col-span-2"
          rotulo={D.email}
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          maxLength={254}
          value={d.email}
          invalido={erro === 'email'}
          onChange={(e) => mudar('email', e.target.value)}
        />
      </div>
      <div className="mt-2"><LinhaErro>{erro ? D.erros[erro] : ''}</LinhaErro></div>
      <BotaoPrincipal className="mt-2">{T.continuar}</BotaoPrincipal>
    </form>
  );
}

// ---------- 2. Sua senha ----------

const CORES_FORCA = ['bg-white/10', 'bg-[#ff6b6b]', 'bg-[#f5b942]', 'bg-[#8fdc5a]', 'bg-[#1fba11]'];

// O medidor só orienta enquanto digita; quem aceita ou recusa a senha é a API.
function PassoSenha({ dados, aoVoltar, aoContinuar }: { dados: Dados; aoVoltar: () => void; aoContinuar: () => void }) {
  const S = T.senha;
  const [senha, setSenha] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [termos, setTermos] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const pessoais = [dados.nome, dados.sobrenome, dados.email];
  const forca = forcaSenha(senha, pessoais);
  const falta = regrasSenha(senha, pessoais).find((r) => !r.ok);

  const aoEnviar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    if (confirmar !== senha) return setErro(S.erros.confirmar);
    if (!termos) return setErro(S.erros.termos);

    setEnviando(true);
    try {
      await cadastrar({ firstName: dados.nome, lastName: dados.sobrenome, email: dados.email, password: senha, acceptTerms: termos });
      aoContinuar();
    } catch (falha) {
      setEnviando(false);
      setErro(falha instanceof ApiError ? falha.message : 'Algo deu errado. Tente de novo.');
    }
  };

  return (
    <form onSubmit={(e) => void aoEnviar(e)} noValidate>
      {/* o navegador associa a senha nova a este login (gerenciador de senhas) */}
      <input type="email" name="username" autoComplete="username" value={dados.email} readOnly hidden />
      <Cabeca titulo={S.titulo} subtitulo={S.subtitulo} />

      <div className="mt-5 flex flex-col gap-2.5 baixa:mt-4">
        <CampoSenha
          rotulo={S.senha}
          autoComplete="new-password"
          maxLength={SENHA_MAXIMA}
          value={senha}
          invalido={Boolean(erro) && erro !== S.erros.termos && erro !== S.erros.confirmar}
          onChange={(e) => { setSenha(e.target.value); setErro(''); }}
        />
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
        <CampoSenha
          rotulo={S.confirmar}
          autoComplete="new-password"
          maxLength={SENHA_MAXIMA}
          value={confirmar}
          invalido={erro === S.erros.confirmar}
          onChange={(e) => { setConfirmar(e.target.value); setErro(''); }}
        />
      </div>

      <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[13px] leading-snug text-white/60">
        <input
          type="checkbox"
          checked={termos}
          onChange={(e) => { setTermos(e.target.checked); setErro(''); }}
          className={cn('mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#1fba11]', erro === S.erros.termos && 'outline outline-1 outline-[#ff6b6b]')}
        />
        <span>
          {/* viram links quando as páginas de Termos e Privacidade existirem */}
          {S.termos[0]}<span className="text-white">{S.termos[1]}</span>
          {S.termos[2]}<span className="text-white">{S.termos[3]}</span>{S.termos[4]}
        </span>
      </label>

      <div className="mt-2"><LinhaErro>{erro}</LinhaErro></div>
      <div className="mt-2 flex gap-2.5">
        <BotaoSecundario aoClicar={aoVoltar}>{T.voltar}</BotaoSecundario>
        <BotaoPrincipal carregando={enviando}>{T.continuar}</BotaoPrincipal>
      </div>
    </form>
  );
}
