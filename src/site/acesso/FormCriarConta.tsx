import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import { BotaoPrincipal, BotaoSecundario, Campo, CampoSenha, LinhaErro } from '@/site/acesso/Campos';
import {
  celularValido, codigoValido, cpfValido, emailValido, esconderEmail, forcaSenha, mascaraCelular,
  mascaraCpf, nomeValido, regrasSenha, SENHA_MAXIMA, senhaAceita, TAMANHO_CODIGO,
} from '@/site/acesso/validacao';
import { cn } from '@/site/componentes/cn';
import { ACESSO } from '@/site/textos';

const T = ACESSO.criarConta;
const ESPERA_REENVIO = 30; // segundos

type Passo = 0 | 1 | 2;
interface Dados { nome: string; sobrenome: string; cpf: string; celular: string; email: string }

/*
 * Cadastro em 3 passos curtos (cada um cabe na tela sem rolar):
 *  1. Seus dados: nome, sobrenome, CPF e celular (identificam a pessoa: um
 *     CPF, uma conta) e o e-mail, que é o login.
 *  2. Sua senha: senha forte (as regras ficam em validacao.ts; a tela só
 *     mostra a força e o que falta, uma coisa por vez), a senha repetida e o
 *     aceite dos termos (LGPD).
 *  3. Confirmar e-mail: código de 6 dígitos. Prova que o e-mail é da pessoa
 *     antes de a conta existir.
 * Sem servidor ainda: qualquer código de 6 números passa e abre o painel.
 */
export default function FormCriarConta({ aoCriar }: { aoCriar: () => void }) {
  const [passo, setPasso] = useState<Passo>(0);
  const [dados, setDados] = useState<Dados>({ nome: '', sobrenome: '', cpf: '', celular: '', email: '' });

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
          {passo === 2 && <PassoCodigo email={dados.email} aoVoltar={() => setPasso(1)} aoConfirmar={aoCriar} />}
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

function Cabeca({ titulo, subtitulo, children }: { titulo: string; subtitulo: string; children?: React.ReactNode }) {
  return (
    <>
      <h1 className="text-[26px] font-semibold tracking-[-0.03em] baixa:text-[22px]">{titulo}</h1>
      <p className="mt-1.5 text-[14px] text-white/50">{subtitulo}{children}</p>
    </>
  );
}

// ---------- 1. Seus dados ----------

type CampoDados = keyof Dados;
const ORDEM: CampoDados[] = ['nome', 'sobrenome', 'cpf', 'celular', 'email'];
const VALIDA: Record<CampoDados, (v: string) => boolean> = {
  nome: nomeValido, sobrenome: nomeValido, cpf: cpfValido, celular: celularValido, email: emailValido,
};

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
    aoContinuar({ ...d, nome: d.nome.trim(), sobrenome: d.sobrenome.trim(), email: d.email.trim().toLowerCase() });
  };

  return (
    <form onSubmit={aoEnviar} noValidate>
      <Cabeca titulo={D.titulo} subtitulo={D.subtitulo} />
      <div className="mt-5 grid grid-cols-2 gap-2.5 baixa:mt-4">
        <Campo rotulo={D.nome} autoComplete="given-name" maxLength={60} value={d.nome} invalido={erro === 'nome'} onChange={(e) => mudar('nome', e.target.value)} />
        <Campo rotulo={D.sobrenome} autoComplete="family-name" maxLength={60} value={d.sobrenome} invalido={erro === 'sobrenome'} onChange={(e) => mudar('sobrenome', e.target.value)} />
        <Campo rotulo={D.cpf} inputMode="numeric" autoComplete="off" value={d.cpf} invalido={erro === 'cpf'} onChange={(e) => mudar('cpf', mascaraCpf(e.target.value))} />
        <Campo rotulo={D.celular} type="tel" inputMode="tel" autoComplete="tel-national" value={d.celular} invalido={erro === 'celular'} onChange={(e) => mudar('celular', mascaraCelular(e.target.value))} />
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

function PassoSenha({ dados, aoVoltar, aoContinuar }: { dados: Dados; aoVoltar: () => void; aoContinuar: () => void }) {
  const S = T.senha;
  const [senha, setSenha] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [termos, setTermos] = useState(false);
  const [erro, setErro] = useState<'senha' | 'confirmar' | 'termos' | null>(null);

  const pessoais = [dados.nome, dados.sobrenome, dados.email];
  const forca = forcaSenha(senha, pessoais);
  // só a primeira regra que falta (uma coisa por vez)
  const falta = regrasSenha(senha, pessoais).find((r) => !r.ok);

  const aoEnviar = (e: FormEvent) => {
    e.preventDefault();
    if (!senhaAceita(senha, pessoais)) return setErro('senha');
    if (confirmar !== senha) return setErro('confirmar');
    if (!termos) return setErro('termos');
    aoContinuar();
  };

  return (
    <form onSubmit={aoEnviar} noValidate>
      {/* o navegador associa a senha nova a este login (gerenciador de senhas) */}
      <input type="email" name="username" autoComplete="username" value={dados.email} readOnly hidden />
      <Cabeca titulo={S.titulo} subtitulo={S.subtitulo} />

      <div className="mt-5 flex flex-col gap-2.5 baixa:mt-4">
        <CampoSenha
          rotulo={S.senha}
          autoComplete="new-password"
          maxLength={SENHA_MAXIMA}
          value={senha}
          invalido={erro === 'senha'}
          onChange={(e) => { setSenha(e.target.value); setErro(null); }}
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
        {/* confirmação: evita criar a conta com uma senha digitada errado */}
        <CampoSenha
          rotulo={S.confirmar}
          autoComplete="new-password"
          maxLength={SENHA_MAXIMA}
          value={confirmar}
          invalido={erro === 'confirmar'}
          onChange={(e) => { setConfirmar(e.target.value); setErro(null); }}
        />
      </div>

      <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[13px] leading-snug text-white/60">
        <input
          type="checkbox"
          checked={termos}
          onChange={(e) => { setTermos(e.target.checked); setErro(null); }}
          className={cn('mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#1fba11]', erro === 'termos' && 'outline outline-1 outline-[#ff6b6b]')}
        />
        <span>
          {S.termos[0]}<a href="#" className="text-white underline underline-offset-2">{S.termos[1]}</a>
          {S.termos[2]}<a href="#" className="text-white underline underline-offset-2">{S.termos[3]}</a>{S.termos[4]}
        </span>
      </label>

      <div className="mt-2"><LinhaErro>{erro ? S.erros[erro] : ''}</LinhaErro></div>
      <div className="mt-2 flex gap-2.5">
        <BotaoSecundario aoClicar={aoVoltar}>{T.voltar}</BotaoSecundario>
        <BotaoPrincipal>{T.continuar}</BotaoPrincipal>
      </div>
    </form>
  );
}

// ---------- 3. Confirmar e-mail ----------

function PassoCodigo({ email, aoVoltar, aoConfirmar }: { email: string; aoVoltar: () => void; aoConfirmar: () => void }) {
  const C = T.codigo;
  const [digitos, setDigitos] = useState<string[]>(() => Array.from({ length: TAMANHO_CODIGO }, () => ''));
  const [erro, setErro] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [espera, setEspera] = useState(ESPERA_REENVIO);
  const [reenviado, setReenviado] = useState(false);
  const caixas = useRef<(HTMLInputElement | null)[]>([]);

  // contagem para poder reenviar (evita disparar e-mails sem parar)
  useEffect(() => {
    if (espera <= 0) return;
    const id = window.setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [espera]);

  useEffect(() => { caixas.current[0]?.focus(); }, []);

  const preencher = (inicio: number, texto: string) => {
    const novos = texto.replace(/\D/g, '').slice(0, TAMANHO_CODIGO - inicio).split('');
    if (!novos.length) return;
    setDigitos((atual) => {
      const prox = [...atual];
      novos.forEach((n, i) => { prox[inicio + i] = n; });
      return prox;
    });
    setErro(false);
    caixas.current[Math.min(inicio + novos.length, TAMANHO_CODIGO - 1)]?.focus();
  };

  const aoTeclar = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digitos[i] && i > 0) {
      e.preventDefault();
      setDigitos((atual) => { const prox = [...atual]; prox[i - 1] = ''; return prox; });
      caixas.current[i - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && i > 0) caixas.current[i - 1]?.focus();
    else if (e.key === 'ArrowRight' && i < TAMANHO_CODIGO - 1) caixas.current[i + 1]?.focus();
  };

  const aoColar = (i: number, e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    preencher(i, e.clipboardData.getData('text'));
  };

  const aoEnviar = (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    if (!codigoValido(digitos.join(''))) return setErro(true);
    setEnviando(true);
    aoConfirmar();
  };

  const reenviar = () => {
    setEspera(ESPERA_REENVIO);
    setReenviado(true);
    setDigitos(Array.from({ length: TAMANHO_CODIGO }, () => ''));
    caixas.current[0]?.focus();
  };

  return (
    <form onSubmit={aoEnviar} noValidate>
      <Cabeca titulo={C.titulo} subtitulo={`${C.subtitulo} `}>
        <span className="font-medium text-white/85">{esconderEmail(email)}</span>
      </Cabeca>

      <fieldset className="mt-6 grid grid-cols-6 gap-2 baixa:mt-5">
        <legend className="sr-only">{C.rotulo}</legend>
        {digitos.map((dig, i) => (
          <input
            key={i}
            ref={(el) => { caixas.current[i] = el; }}
            value={dig}
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            aria-label={`${C.rotulo}, dígito ${i + 1}`}
            aria-invalid={erro || undefined}
            maxLength={TAMANHO_CODIGO}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '');
              if (v.length > 1) return preencher(i, v); // preenchimento automático do celular
              setDigitos((atual) => { const prox = [...atual]; prox[i] = v; return prox; });
              setErro(false);
              if (v && i < TAMANHO_CODIGO - 1) caixas.current[i + 1]?.focus();
            }}
            onKeyDown={(e) => aoTeclar(i, e)}
            onPaste={(e) => aoColar(i, e)}
            onFocus={(e) => e.target.select()}
            className={cn(
              'h-14 w-full min-w-0 rounded-xl border bg-black/40 text-center text-[22px] font-semibold text-white outline-none transition-colors baixa:h-12',
              erro ? 'border-[#ff6b6b]/60' : 'border-white/10 focus:border-[#1fba11]/70'
            )}
          />
        ))}
      </fieldset>

      <div className="mt-3 flex items-center justify-between text-[13px]">
        <span className="flex items-center gap-1.5 text-white/40">
          <ShieldCheck className="h-4 w-4" /> {reenviado && espera > 0 ? C.reenviado : ''}
        </span>
        <button
          type="button"
          disabled={espera > 0}
          onClick={reenviar}
          className="text-white/60 transition-colors enabled:hover:text-white disabled:text-white/30"
        >
          {espera > 0 ? C.reenviarEm(espera) : C.reenviar}
        </button>
      </div>

      <div className="mt-2"><LinhaErro>{erro ? C.erro : ''}</LinhaErro></div>
      <div className="mt-2 flex gap-2.5">
        <BotaoSecundario aoClicar={aoVoltar}>{T.voltar}</BotaoSecundario>
        <BotaoPrincipal carregando={enviando}>{C.botao}</BotaoPrincipal>
      </div>
    </form>
  );
}
