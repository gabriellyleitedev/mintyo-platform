import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { ShieldCheck } from 'lucide-react';
import { ApiError } from '@/api/client';
import { BotaoPrincipal, BotaoSecundario, LinhaErro } from '@/site/acesso/Campos';
import { esconderEmail, TAMANHO_CODIGO } from '@/site/acesso/validacao';
import { cn } from '@/site/componentes/cn';
import { ACESSO } from '@/site/textos';

const C = ACESSO.codigo;
// A API manda no máximo um código por minuto
const ESPERA_REENVIO = 60;
const vazio = () => Array.from({ length: TAMANHO_CODIGO }, () => '');

interface PassoCodigoProps {
  email: string;
  titulo: string;
  subtitulo: string;
  botao: string;
  aoConfirmar: (codigo: string) => Promise<void>;
  aoReenviar?: () => Promise<unknown>;
  aoVoltar?: () => void;
}

// Seis caixas para o código enviado por e-mail (confirmar a conta ou destravar o login).
export default function PassoCodigo({ email, titulo, subtitulo, botao, aoConfirmar, aoReenviar, aoVoltar }: PassoCodigoProps) {
  const [digitos, setDigitos] = useState(vazio);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [espera, setEspera] = useState(ESPERA_REENVIO);
  const [reenviado, setReenviado] = useState(false);
  const caixas = useRef<(HTMLInputElement | null)[]>([]);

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
    setErro('');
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

  const recomecar = () => {
    setDigitos(vazio());
    caixas.current[0]?.focus();
  };

  const aoEnviar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    const codigo = digitos.join('');
    if (codigo.length !== TAMANHO_CODIGO) return setErro(C.erro);
    setEnviando(true);
    try {
      await aoConfirmar(codigo);
    } catch (falha) {
      setErro(falha instanceof ApiError ? falha.message : 'Algo deu errado. Tente de novo.');
      setEnviando(false);
      recomecar();
    }
  };

  const reenviar = async () => {
    if (!aoReenviar) return;
    setEspera(ESPERA_REENVIO);
    setReenviado(false);
    setErro('');
    recomecar();
    try {
      await aoReenviar();
      setReenviado(true);
    } catch (falha) {
      setErro(falha instanceof ApiError ? falha.message : 'Não foi possível reenviar. Tente de novo.');
    }
  };

  return (
    <form onSubmit={(e) => void aoEnviar(e)} noValidate>
      <h1 className="text-[26px] font-semibold tracking-[-0.03em] baixa:text-[22px]">{titulo}</h1>
      <p className="mt-1.5 text-[14px] text-white/50">
        {subtitulo} <span className="font-medium text-white/85">{esconderEmail(email)}</span>
      </p>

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
            aria-invalid={Boolean(erro) || undefined}
            maxLength={TAMANHO_CODIGO}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '');
              if (v.length > 1) return preencher(i, v); // preenchimento automático do celular
              setDigitos((atual) => { const prox = [...atual]; prox[i] = v; return prox; });
              setErro('');
              if (v && i < TAMANHO_CODIGO - 1) caixas.current[i + 1]?.focus();
            }}
            onKeyDown={(e) => aoTeclar(i, e)}
            onPaste={(e) => aoColar(i, e)}
            onFocus={(e) => e.target.select()}
            className={cn(
              'h-14 w-full min-w-0 rounded-xl border bg-black/40 text-center text-[22px] font-semibold text-white outline-none transition-colors baixa:h-12',
              erro ? 'border-[#ff6b6b]/60' : 'border-white/10 focus:border-[#8ccf1d]/70'
            )}
          />
        ))}
      </fieldset>

      <div className="mt-3 flex min-h-5 items-center justify-between text-[13px]">
        <span className="flex items-center gap-1.5 text-white/40">
          <ShieldCheck className="h-4 w-4" /> {reenviado && espera > 0 ? C.reenviado : ''}
        </span>
        {aoReenviar && (
          <button
            type="button"
            disabled={espera > 0}
            onClick={() => void reenviar()}
            className="text-white/60 transition-colors enabled:hover:text-white disabled:text-white/30"
          >
            {espera > 0 ? C.reenviarEm(espera) : C.reenviar}
          </button>
        )}
      </div>

      <div className="mt-2"><LinhaErro>{erro}</LinhaErro></div>
      <div className="mt-2 flex gap-2.5">
        {aoVoltar && <BotaoSecundario aoClicar={aoVoltar}>{ACESSO.criarConta.voltar}</BotaoSecundario>}
        <BotaoPrincipal carregando={enviando}>{botao}</BotaoPrincipal>
      </div>
    </form>
  );
}
