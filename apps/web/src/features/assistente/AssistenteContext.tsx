import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { conversar, sintetizarFala, statusAssistente, type AcaoAssistente, type PaginaAssistente, type RascunhoLancamento } from '@/api/assistente';
import { ApiError } from '@/api/client';
import { ROUTES, type Rota } from '@/constants/navigation';
import { useLancamentos } from '@/context/LancamentosContext';
import { usePreferencias } from '@/context/PreferenciasContext';
import { dataISOParaBR } from '@/domain/datas';
import { statusDoTipo, type Lancamento, type MetodoPagamento, type TipoLancamento } from '@/types/lancamento';
import { novoIdLancamento } from '@/utils/id';
import { desligarMicrofone, ligarMicrofone } from './nivel';
import { somDesligar, somLigar } from './som';
import { calar, dividirFala, falar, falarDisponivel, MicrofoneBloqueado, ouvir, ouvirDisponivel, temVozNatural, vozesProntas } from './voz';

export type ModoVoz = 'parado' | 'acordando' | 'cumprimentando' | 'ouvindo' | 'pensando' | 'falando';

export interface Mensagem {
  role: 'user' | 'assistant';
  text: string;
  /** Aviso de falha: aparece na conversa, mas não volta para a IA */
  erro?: boolean;
}

export interface Rascunho {
  id: string;
  draft: RascunhoLancamento;
}

export interface Cursor {
  x: number;
  y: number;
  clicando: boolean;
}

interface AssistenteValue {
  /** undefined enquanto a API não respondeu */
  ligado: boolean | undefined;
  modo: ModoVoz;
  /** O que está sendo ouvido ou falado agora */
  legenda: string;
  historico: Mensagem[];
  pensandoTexto: boolean;
  chatAberto: boolean;
  abrirChat: (pergunta?: string) => void;
  fecharChat: () => void;
  enviarTexto: (texto: string) => void;
  ativarVoz: () => void;
  encerrarVoz: () => void;
  rascunhos: Rascunho[];
  confirmar: (id: string) => void;
  descartar: (id: string) => void;
  cursor: Cursor | null;
  destaque: DOMRect | null;
}

const Contexto = createContext<AssistenteValue | null>(null);

const ROTA: Record<PaginaAssistente, Rota> = {
  overview: ROUTES.visaoGeral,
  new_transaction: ROUTES.lancamento,
  balance: ROUTES.evolucaoSaldo,
  result: ROUTES.resultado,
  forecast: ROUTES.fluxoProjetado,
  settings: ROUTES.configuracoes,
};
const PAGINA = Object.fromEntries(Object.entries(ROTA).map(([p, r]) => [r, p])) as Record<string, PaginaAssistente>;

const TIPO: Record<RascunhoLancamento['type'], TipoLancamento> = { INCOME: 'Entrada', EXPENSE: 'Saída', INVESTMENT: 'Investimento' };
const METODO: Record<RascunhoLancamento['paymentMethod'], MetodoPagamento> = { PIX: 'Pix', DEBIT: 'Débito', CREDIT: 'Crédito', CASH: 'Dinheiro' };

const DESPEDIDA = /^(tchau|obrigad[oa]|valeu|era s[oó] isso|pode parar|pode desligar|desliga|at[eé] mais)\b/i;
const CONFIRMA = /^(sim|confirm[ao]|pode (lan[cç]ar|salvar|confirmar)|isso( mesmo)?|lan[cç]a|salva)\b/i;
const MAX_MENSAGENS = 20;

function saudacao(nome: string) {
  const oi = nome ? `Oi, ${nome}.` : 'Oi.';
  const frases = ['Como posso te ajudar?', 'Precisa de alguma coisa?', 'Estou aqui, pode falar.'];
  return `${oi} ${frases[Math.floor(Math.random() * frases.length)]}`;
}

function mensagemDeErro(erro: unknown): string {
  if (erro instanceof ApiError && erro.status === 429) return 'Foram muitas perguntas seguidas. Espere um minutinho e me chame de novo.';
  if (erro instanceof ApiError) return erro.message;
  return 'Não consegui falar com o servidor agora.';
}

const esperar = (ms: number, sinal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms);
    sinal.addEventListener('abort', () => { clearTimeout(t); resolve(); }, { once: true });
  });

// A tela nova pode demorar a montar (dados chegando): procura o ponto por alguns segundos.
async function esperarElemento(alvo: string, sinal: AbortSignal): Promise<HTMLElement | null> {
  for (let i = 0; i < 40 && !sinal.aborted; i++) {
    const el = document.querySelector<HTMLElement>(`[data-assistente="${CSS.escape(alvo)}"]`);
    if (el && el.getBoundingClientRect().width > 0) return el;
    await esperar(150, sinal);
  }
  return null;
}

function paraLancamento({ draft }: Rascunho): Lancamento {
  const tipo = TIPO[draft.type];
  return {
    id: novoIdLancamento(),
    tipo,
    data: draft.date,
    dataDisplay: dataISOParaBR(draft.date),
    categoria: draft.category,
    valor: draft.amountCents / 100,
    status: statusDoTipo(tipo, draft.status === 'COMPLETED'),
    metodo: METODO[draft.paymentMethod],
    conta: draft.account,
    outroBanco: '',
  };
}

export function AssistenteProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { adicionarLancamento } = useLancamentos();
  const { preferencias } = usePreferencias();
  const status = useQuery({ queryKey: ['assistente', 'status'], queryFn: statusAssistente, staleTime: 5 * 60_000 });

  const [modo, setModo] = useState<ModoVoz>('parado');
  const [legenda, setLegenda] = useState('');
  const [historico, setHistorico] = useState<Mensagem[]>([]);
  const [pensandoTexto, setPensandoTexto] = useState(false);
  const [chatAberto, setChatAberto] = useState(false);
  const [rascunhos, setRascunhos] = useState<Rascunho[]>([]);
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const [destaque, setDestaque] = useState<DOMRect | null>(null);

  // A conversa por voz roda num laço longo: lê sempre o valor atual pelas refs
  const historicoRef = useRef<Mensagem[]>([]);
  const rascunhosRef = useRef<Rascunho[]>([]);
  const paginaRef = useRef<PaginaAssistente | undefined>(undefined);
  const vozRef = useRef<AbortController | null>(null);
  const chatRef = useRef<AbortController | null>(null);
  useEffect(() => { paginaRef.current = PAGINA[pathname]; }, [pathname]);
  useEffect(() => { rascunhosRef.current = rascunhos; }, [rascunhos]);

  const adicionar = useCallback((m: Mensagem) => {
    historicoRef.current = [...historicoRef.current, m];
    setHistorico(historicoRef.current);
  }, []);

  const confirmar = useCallback((id: string) => {
    const r = rascunhosRef.current.find((x) => x.id === id);
    if (!r) return;
    adicionarLancamento(paraLancamento(r));
    setRascunhos((lista) => lista.filter((x) => x.id !== id));
    toast.success('Lançamento salvo');
  }, [adicionarLancamento]);
  const descartar = useCallback((id: string) => setRascunhos((lista) => lista.filter((x) => x.id !== id)), []);

  // Vai até a tela e "usa" como uma pessoa: rola até cada ponto, mostra e toca nos botões.
  const percorrer = useCallback(async (pagina: PaginaAssistente, passos: string[], sinal: AbortSignal) => {
    const calmo = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    void navigate(ROTA[pagina]);
    // A setinha sai da ilha do topo
    setCursor({ x: window.innerWidth / 2, y: 60, clicando: false });
    for (const passo of passos) {
      const el = await esperarElemento(passo, sinal);
      if (!el || sinal.aborted) continue;
      el.scrollIntoView({ behavior: calmo ? 'auto' : 'smooth', block: 'center' });
      await esperar(calmo ? 100 : 550, sinal);
      const caixa = el.getBoundingClientRect();
      setCursor({ x: caixa.left + caixa.width / 2, y: caixa.top + Math.min(caixa.height / 2, 48), clicando: false });
      await esperar(calmo ? 100 : 650, sinal);
      setDestaque(caixa);
      if (el instanceof HTMLButtonElement) {
        setCursor((c) => c && { ...c, clicando: true });
        await esperar(160, sinal);
        el.click();
        await esperar(220, sinal);
        setCursor((c) => c && { ...c, clicando: false });
      }
      await esperar(1100, sinal);
      setDestaque(null);
    }
    await esperar(600, sinal);
    setCursor(null);
    setDestaque(null);
  }, [navigate]);

  const executar = useCallback((acoes: AcaoAssistente[], sinal: AbortSignal): Promise<void> => {
    const novos = acoes.flatMap((a) => (a.type === 'confirm_transaction' ? [{ id: novoIdLancamento(), draft: a.draft }] : []));
    if (novos.length) setRascunhos((lista) => [...lista, ...novos]);
    const ir = acoes.find((a) => a.type === 'navigate');
    if (!ir || ir.type !== 'navigate') return Promise.resolve();
    setChatAberto(false);
    return percorrer(ir.page, ir.steps, sinal);
  }, [percorrer]);

  const perguntar = useCallback(async (texto: string, sinal: AbortSignal) => {
    adicionar({ role: 'user', text: texto });
    const conversa = historicoRef.current
      .filter((m) => !m.erro)
      .slice(-MAX_MENSAGENS)
      .map((m) => ({ role: m.role, text: m.text.slice(0, 2000) }));
    try {
      const r = await conversar(conversa, paginaRef.current, sinal);
      adicionar({ role: 'assistant', text: r.reply });
      return { resposta: r.reply, passeio: executar(r.actions, sinal) };
    } catch (erro) {
      if (sinal.aborted) throw erro;
      const aviso = mensagemDeErro(erro);
      adicionar({ role: 'assistant', text: aviso, erro: true });
      return { resposta: aviso, passeio: Promise.resolve() };
    }
  }, [adicionar, executar]);

  // UMA voz por conversa, escolhida ao ligar (depois de as vozes do navegador carregarem), para nunca misturar:
  // voz natural do navegador (Edge: instantânea e sem cota) ou, sem ela, a do servidor (Aoede).
  const vozDaConversa = useRef<'natural' | 'servidor'>('servidor');
  const vozDoServidor = status.data?.voice === true;

  // Pede a voz do servidor já (enquanto a luz acende ou a resposta aparece); undefined = voz natural do navegador
  const prepararFala = useCallback(
    (texto: string, sinal: AbortSignal) =>
      vozDaConversa.current === 'servidor' && vozDoServidor ? sintetizarFala(texto, sinal).catch(() => null) : undefined,
    [vozDoServidor],
  );

  // Fala em partes: todas as vozes são pedidas já, e a primeira (curta) fica pronta antes
  // `antes`: o que precisa terminar de tocar primeiro (a voz é pedida já, mas só toca depois)
  const falarEmPartes = useCallback(async (texto: string, sinal: AbortSignal, antes: Promise<void> = Promise.resolve()) => {
    const partes = dividirFala(texto);
    const vozes = partes.map((p) => prepararFala(p, sinal));
    await antes;
    for (let i = 0; i < partes.length && !sinal.aborted; i++) await falar(partes[i], sinal, vozes[i]);
  }, [prepararFala]);

  // "Hum, deixa eu ver.": só se a voz dela já estiver pronta em 1,2 s (senão fica quieta, sem trocar de voz)
  const fillers = status.data?.fillers;
  const enrolar = useCallback(async (sinal: AbortSignal) => {
    if (!fillers?.length) return;
    const frase = fillers[Math.floor(Math.random() * fillers.length)];
    // Só com a voz natural do navegador (sai na hora); a do servidor tem cota pequena demais para isso
    if (vozDaConversa.current === 'natural') await falar(frase, sinal);
  }, [fillers]);

  const encerrarVoz = useCallback(() => {
    vozRef.current?.abort();
    calar();
  }, []);

  const abrirChat = useCallback((pergunta?: string) => {
    encerrarVoz();
    setChatAberto(true);
    if (pergunta?.trim()) {
      chatRef.current?.abort();
      const controle = new AbortController();
      chatRef.current = controle;
      setPensandoTexto(true);
      void perguntar(pergunta.trim(), controle.signal)
        .catch(() => undefined)
        .finally(() => { if (chatRef.current === controle) setPensandoTexto(false); });
    }
  }, [encerrarVoz, perguntar]);

  const fecharChat = useCallback(() => setChatAberto(false), []);
  const enviarTexto = useCallback((texto: string) => abrirChat(texto), [abrirChat]);

  const ativarVoz = useCallback(() => {
    if (vozRef.current) { encerrarVoz(); return; }
    if (!ouvirDisponivel()) {
      toast('Para falar com a Treeyo, use o Chrome ou o Edge. Abri a conversa por texto.');
      abrirChat();
      return;
    }
    const controle = new AbortController();
    vozRef.current = controle;
    const sinal = controle.signal;
    const nome = preferencias.apelido;
    somLigar();
    void ligarMicrofone();
    // Acorda a API enquanto cumprimenta (a grátis dorme e leva alguns segundos)
    void status.refetch();

    void (async () => {
      try {
        // Primeiro a luz percorre a tela; só depois ela fala. Enquanto isso, escolhe a voz e já prepara o "Oi"
        const inicio = Date.now();
        setModo('acordando');
        if (falarDisponivel()) await vozesProntas();
        vozDaConversa.current = temVozNatural() ? 'natural' : 'servidor';
        const oi = saudacao(nome);
        const vozDoOi = prepararFala(oi, sinal);
        const acordar = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 200 : 1450;
        await esperar(Math.max(0, acordar - (Date.now() - inicio)), sinal);
        if (sinal.aborted) return;
        setModo('cumprimentando');
        setLegenda(oi);
        await falar(oi, sinal, vozDoOi);
        let silencios = 0;
        while (!sinal.aborted) {
          setModo('ouvindo');
          setLegenda('');
          const texto = await ouvir(setLegenda, sinal);
          if (sinal.aborted) break;
          if (!texto) {
            if (++silencios >= 2) break;
            continue;
          }
          silencios = 0;

          if (DESPEDIDA.test(texto)) {
            const tchau = nome ? `Até já, ${nome}.` : 'Até já.';
            setModo('falando');
            setLegenda(tchau);
            await falar(tchau, sinal, prepararFala(tchau, sinal));
            break;
          }
          if (rascunhosRef.current.length && CONFIRMA.test(texto)) {
            rascunhosRef.current.forEach((r) => confirmar(r.id));
            setModo('falando');
            setLegenda('Pronto, lancei.');
            await falar('Pronto, lancei.', sinal, prepararFala('Pronto, lancei.', sinal));
            continue;
          }

          setModo('pensando');
          setLegenda(texto);
          const pedido = perguntar(texto, sinal);
          // Demorou mais de 1 s: ela reage ("Hum, deixa eu ver.") enquanto a resposta chega
          const chegou = await Promise.race([pedido.then(() => true), esperar(1000, sinal).then(() => false)]);
          const enrolando = chegou || sinal.aborted ? Promise.resolve() : enrolar(sinal);
          const { resposta, passeio } = await pedido;
          if (sinal.aborted) break;
          const fala = falarEmPartes(resposta, sinal, enrolando);
          await enrolando;
          setModo('falando');
          setLegenda(resposta);
          await Promise.all([fala, passeio]);
        }
      } catch (erro) {
        if (erro instanceof MicrofoneBloqueado) toast.error(erro.message);
      } finally {
        if (vozRef.current === controle) {
          vozRef.current = null;
          desligarMicrofone();
          somDesligar();
          setModo('parado');
          setLegenda('');
          setCursor(null);
          setDestaque(null);
        }
      }
    })();
  }, [abrirChat, confirmar, encerrarVoz, enrolar, falarEmPartes, perguntar, prepararFala, preferencias.apelido, status]);

  // Esc desliga a voz; sair do painel também
  useEffect(() => {
    if (modo === 'parado') return;
    const aoTeclar = (e: KeyboardEvent) => e.key === 'Escape' && encerrarVoz();
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [modo, encerrarVoz]);
  useEffect(() => () => { vozRef.current?.abort(); chatRef.current?.abort(); calar(); desligarMicrofone(); }, []);

  const valor = useMemo(
    (): AssistenteValue => ({
      ligado: status.data?.enabled,
      modo, legenda, historico, pensandoTexto, chatAberto,
      abrirChat, fecharChat, enviarTexto, ativarVoz, encerrarVoz,
      rascunhos, confirmar, descartar, cursor, destaque,
    }),
    [status.data?.enabled, modo, legenda, historico, pensandoTexto, chatAberto, abrirChat, fecharChat, enviarTexto, ativarVoz, encerrarVoz, rascunhos, confirmar, descartar, cursor, destaque],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useAssistente(): AssistenteValue {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useAssistente precisa estar dentro do AssistenteProvider');
  return valor;
}
