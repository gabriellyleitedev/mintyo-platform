import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { cadastrar, reenviarCodigo } from '@/api/auth';
import { ApiError } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { BotaoPrincipal, BotaoSecundario, Campo, LinhaErro } from '@/site/acesso/Campos';
import CamposNovaSenha from '@/site/acesso/CamposNovaSenha';
import PassoCodigo from '@/site/acesso/PassoCodigo';
import { emailValido, nomeValido, normalizarEmail } from '@/site/acesso/validacao';
import { cn } from '@/site/componentes/cn';
import { planoDoLink, type Plano } from '@/site/planos';
import { ROTAS_SITE } from '@/site/rotas';
import { ACESSO, PLANOS } from '@/site/textos';

const T = ACESSO.criarConta;

type Passo = 0 | 1 | 2 | 3;
interface Dados { nome: string; sobrenome: string; email: string }

// Cadastro em 4 passos: plano (pulado se já veio no link ou se só existe um), dados, senha (a conta é criada aqui) e código de
// confirmação do e-mail.
// Com um plano só, não há o que escolher: o cadastro começa direto nos dados
const PLANO_UNICO = PLANOS.itens.length === 1;

export default function FormCriarConta({ aoCriar }: { aoCriar: () => void }) {
  const { confirmarEmail } = useAuth();
  const { search } = useLocation();
  const [plano, setPlano] = useState<Plano | null>(() => planoDoLink(search) ?? (PLANO_UNICO ? PLANOS.itens[0] : null));
  const [passo, setPasso] = useState<Passo>(plano ? 1 : 0);
  const [dados, setDados] = useState<Dados>({ nome: '', sobrenome: '', email: '' });
  // Só na memória, até confirmar: é a senha que fica valendo na conta
  const [senha, setSenha] = useState('');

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
          {passo === 0 && <PassoPlano inicial={plano} aoContinuar={(p) => { setPlano(p); setPasso(1); }} />}
          {passo === 1 && plano && <PassoDados plano={plano} inicial={dados} aoVoltar={PLANO_UNICO ? undefined : () => setPasso(0)} aoContinuar={(d) => { setDados(d); setPasso(2); }} />}
          {passo === 2 && plano && <PassoSenha plano={plano} dados={dados} aoVoltar={() => setPasso(1)} aoContinuar={(s) => { setSenha(s); setPasso(3); }} />}
          {passo === 3 && (
            <PassoCodigo
              email={dados.email}
              {...T.codigo}
              aoConfirmar={async (codigo) => {
                await confirmarEmail(dados.email, codigo, senha);
                aoCriar();
              }}
              aoReenviar={() => reenviarCodigo(dados.email)}
              aoVoltar={() => { setSenha(''); setPasso(1); }}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </>
  );
}

// Quatro tracinhos: quanto do cadastro já foi
function Etapas({ passo }: { passo: Passo }) {
  return (
    <div className="mb-6 baixa:mb-4" role="progressbar" aria-valuemin={1} aria-valuemax={4} aria-valuenow={passo + 1} aria-label="Etapas do cadastro">
      <div className="flex gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
            <motion.span
              className="block h-full rounded-full bg-[#8ccf1d]"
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

// ---------- 1. Seu plano ----------

function PassoPlano({ inicial, aoContinuar }: { inicial: Plano | null; aoContinuar: (p: Plano) => void }) {
  const [plano, setPlano] = useState(inicial);
  const [erro, setErro] = useState('');

  const aoEnviar = (e: FormEvent) => {
    e.preventDefault();
    if (!plano) return setErro(T.plano.erro);
    aoContinuar(plano);
  };

  return (
    <form onSubmit={aoEnviar} noValidate>
      <Cabeca titulo={T.plano.titulo} subtitulo={T.plano.subtitulo} />
      <div role="radiogroup" aria-label={T.plano.titulo} className="mt-5 flex flex-col gap-2.5 baixa:mt-4">
        {PLANOS.itens.map((p) => (
          <label
            key={p.id}
            className={cn(
              'flex cursor-pointer items-start gap-3 rounded-xl border bg-black/40 px-4 py-3 transition-colors duration-200',
              plano?.id === p.id ? 'border-[#8ccf1d]/70' : 'border-white/10 hover:border-white/25'
            )}
          >
            <input
              type="radio"
              name="plano"
              checked={plano?.id === p.id}
              onChange={() => { setPlano(p); setErro(''); }}
              className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#8ccf1d]"
            />
            <span className="min-w-0">
              <span className="flex items-center gap-2 text-[15px] font-semibold">
                {p.nome}
                {p.destaque && <span className="rounded-full bg-[#8ccf1d] px-2 py-0.5 text-[11px] text-[#041a02]">{PLANOS.destaque}</span>}
              </span>
              <span className="mt-0.5 block text-[13px] leading-snug text-white/50">{p.recursos.join(' · ')}</span>
            </span>
          </label>
        ))}
      </div>
      <div className="mt-2"><LinhaErro>{erro}</LinhaErro></div>
      <BotaoPrincipal className="mt-2">{T.continuar}</BotaoPrincipal>
    </form>
  );
}

// ---------- 2. Seus dados ----------

type CampoDados = keyof Dados;
const ORDEM: CampoDados[] = ['nome', 'sobrenome', 'email'];
const VALIDA: Record<CampoDados, (v: string) => boolean> = { nome: nomeValido, sobrenome: nomeValido, email: emailValido };

function PassoDados({ plano, inicial, aoVoltar, aoContinuar }: { plano: Plano; inicial: Dados; aoVoltar?: () => void; aoContinuar: (d: Dados) => void }) {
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
      <Cabeca titulo={D.titulo} subtitulo={`${T.plano.escolhido} ${plano.nome}. ${D.subtitulo}`} />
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
      <div className="mt-2 flex gap-2.5">
        {aoVoltar && <BotaoSecundario aoClicar={aoVoltar}>{T.voltar}</BotaoSecundario>}
        <BotaoPrincipal>{T.continuar}</BotaoPrincipal>
      </div>
    </form>
  );
}

// ---------- 3. Sua senha ----------

function PassoSenha({ plano, dados, aoVoltar, aoContinuar }: { plano: Plano; dados: Dados; aoVoltar: () => void; aoContinuar: (senha: string) => void }) {
  const S = T.senha;
  const [senha, setSenha] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [termos, setTermos] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const aoEnviar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    if (confirmar !== senha) return setErro(S.erros.confirmar);
    if (!termos) return setErro(S.erros.termos);

    setEnviando(true);
    try {
      await cadastrar({ firstName: dados.nome, lastName: dados.sobrenome, email: dados.email, password: senha, plan: plano.id, acceptTerms: termos });
      aoContinuar(senha);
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

      <CamposNovaSenha
        senha={senha}
        confirmar={confirmar}
        pessoais={[dados.nome, dados.sobrenome, dados.email]}
        senhaInvalida={Boolean(erro) && erro !== S.erros.termos && erro !== S.erros.confirmar}
        confirmarInvalida={erro === S.erros.confirmar}
        aoMudarSenha={(v) => { setSenha(v); setErro(''); }}
        aoMudarConfirmar={(v) => { setConfirmar(v); setErro(''); }}
      />

      <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[13px] leading-snug text-white/60">
        <input
          type="checkbox"
          checked={termos}
          onChange={(e) => { setTermos(e.target.checked); setErro(''); }}
          className={cn('mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#8ccf1d]', erro === S.erros.termos && 'outline outline-1 outline-[#ff6b6b]')}
        />
        <span>
          {/* em outra aba: o cadastro não se perde */}
          {S.termos[0]}<Link to={ROTAS_SITE.termos} target="_blank" className="text-white underline">{S.termos[1]}</Link>
          {S.termos[2]}<Link to={ROTAS_SITE.privacidade} target="_blank" className="text-white underline">{S.termos[3]}</Link>{S.termos[4]}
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
