import { APRESENTACAO } from './apresentacao';
import { useTheme } from '@/context/ThemeContext';
import { demoAtiva } from '@/demo/demo';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { buscarConversa, conversar, iniciarAoVivo, rodarFerramenta, salvarTroca, sintetizarFala, statusAssistente, type AcaoAssistente, type CartaoTela, type ContaIA, type PaginaAssistente, type RascunhoLancamento } from '@/api/assistente';
import { ApiError } from '@/api/client';
import { ROUTES, type Rota } from '@/constants/navigation';
import { useLancamentos } from '@/context/LancamentosContext';
import { usePreferencias } from '@/context/PreferenciasContext';
import { dataISOParaBR, dataLocalISO } from '@/domain/datas';
import { toastComDesfazer } from '@/features/lancamentos/desfazer';
import { statusDoTipo, type Lancamento, type MetodoPagamento, type TipoLancamento } from '@/types/lancamento';
import { novoIdLancamento } from '@/utils/id';
import { AoVivoIndisponivel, conversarAoVivo } from './aoVivo';
import { ehDespedida } from './despedida';
import { desligarMicrofone, destravarAudio, ligarMicrofone } from './nivel';
import { noIOS } from './plataforma';
import { lerUltimaConversa, marcarConversa, pedidoDeOi, saudacaoFalada, tipoDeReencontro, type Reencontro } from './reencontro';
import { somDesligar, somLigar } from './som';
import { calar, dividirFala, falar, falarDisponivel, MicrofoneBloqueado, ouvir, ouvirDisponivel, temVozNatural, vozesProntas } from './voz';

export type ModoVoz = 'parado' | 'acordando' | 'cumprimentando' | 'ouvindo' | 'pensando' | 'falando';

export interface Mensagem {
  role: 'user' | 'assistant';
  text: string;
  erro?: boolean;
  cartoes?: CartaoTela[];
}

export type Rascunho = { id: string } & (
  | { kind: 'lancar'; draft: RascunhoLancamento }
  | { kind: 'pagar'; conta: ContaIA }
  | { kind: 'adiar'; conta: ContaIA; data: string }
  | { kind: 'cobrar'; conta: ContaIA; mensagem: string }
);

export interface Cursor {
  x: number;
  y: number;
  clicando: boolean;
}

interface AssistenteValue {
  ligado: boolean | undefined;
  modo: ModoVoz;
  legenda: string;
  historico: Mensagem[];
  pensandoTexto: boolean;
  chatAberto: boolean;
  abrirChat: (pergunta?: string) => void;
  conversaId: string | undefined;
  novaConversa: () => void;
  abrirConversa: (id: string) => Promise<void>;
  fecharChat: () => void;
  enviarTexto: (texto: string) => void;
  ativarVoz: () => void;
  encerrarVoz: () => void;
  rascunhos: Rascunho[];
  cartoes: CartaoTela[];
  telaCheia: boolean;
  confirmar: (id: string) => void;
  descartar: (id: string) => void;
  nomeIA: string;
  nomePessoa: string;
  cursor: Cursor | null;
  destaque: DOMRect | null;
}

const Contexto = createContext<AssistenteValue | null>(null);

const ROTA: Record<PaginaAssistente, Rota> = {
  overview: ROUTES.visaoGeral,
  ai_center: ROUTES.visaoGeral,
  new_transaction: ROUTES.lancamento,
  bills: ROUTES.contas,
  balance: ROUTES.evolucaoSaldo,
  result: ROUTES.resultado,
  forecast: ROUTES.fluxoProjetado,
  settings: ROUTES.configuracoes,
};
const PAGINA = Object.fromEntries(Object.entries(ROTA).filter(([p]) => p !== 'ai_center').map(([p, r]) => [r, p])) as Record<string, PaginaAssistente>;

const TIPO: Record<RascunhoLancamento['type'], TipoLancamento> = { INCOME: 'Entrada', EXPENSE: 'Saída', INVESTMENT: 'Investimento' };
const METODO: Record<RascunhoLancamento['paymentMethod'], MetodoPagamento> = { PIX: 'Pix', DEBIT: 'Débito', CREDIT: 'Crédito', CASH: 'Dinheiro' };

const CONFIRMA = /^(sim|confirm[ao]|pode (lan[cç]ar|salvar|confirmar)|isso( mesmo)?|lan[cç]a|salva)\b/i;
const MAX_MENSAGENS = 20;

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

async function esperarElemento(alvo: string, sinal: AbortSignal): Promise<HTMLElement | null> {
  for (let i = 0; i < 16 && !sinal.aborted; i++) {
    const el = document.querySelector<HTMLElement>(`[data-assistente="${CSS.escape(alvo)}"]`);
    if (el && el.getBoundingClientRect().width > 0) return el;
    await esperar(150, sinal);
  }
  return null;
}

function paraRascunho(a: AcaoAssistente): Rascunho | null {
  const id = novoIdLancamento();
  if (a.type === 'confirm_transaction') return { id, kind: 'lancar', draft: a.draft };
  if (a.type === 'confirm_settle') return { id, kind: 'pagar', conta: a.bill };
  if (a.type === 'confirm_reschedule') return { id, kind: 'adiar', conta: a.bill, data: a.date };
  if (a.type === 'charge_message') return { id, kind: 'cobrar', conta: a.bill, mensagem: a.message };
  return null;
}

function paraLancamento(draft: RascunhoLancamento): Lancamento {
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
    contato: draft.contact ?? '',
    descricao: draft.description ?? '',
    origem: 'assistente',
  };
}

export function AssistenteProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { lancamentos, adicionarLancamento, atualizarLancamento } = useLancamentos();
  const { preferencias } = usePreferencias();
  const queryClient = useQueryClient();
  const { setTema } = useTheme();
  const status = useQuery({ queryKey: ['assistente', 'status'], queryFn: statusAssistente, staleTime: 5 * 60_000 });

  const [modo, setModo] = useState<ModoVoz>('parado');
  const [legenda, setLegenda] = useState('');
  const [historico, setHistorico] = useState<Mensagem[]>([]);
  const [pensandoTexto, setPensandoTexto] = useState(false);
  const [chatAberto, setChatAberto] = useState(false);
  const [rascunhos, setRascunhos] = useState<Rascunho[]>([]);
  const [cartoes, setCartoes] = useState<CartaoTela[]>([]);
  const [telaCheia, setTelaCheia] = useState(false);
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const [destaque, setDestaque] = useState<DOMRect | null>(null);

  const historicoRef = useRef<Mensagem[]>([]);
  const conversaIdRef = useRef<string | undefined>(undefined);
  const [conversaId, setConversaId] = useState<string | undefined>(undefined);
  const rascunhosRef = useRef<Rascunho[]>([]);
  const paginaRef = useRef<PaginaAssistente | undefined>(undefined);
  const vozRef = useRef<AbortController | null>(null);
  const chatRef = useRef<AbortController | null>(null);
  useEffect(() => { paginaRef.current = PAGINA[pathname]; }, [pathname]);
  useEffect(() => { rascunhosRef.current = rascunhos; }, [rascunhos]);
  const lancamentosRef = useRef(lancamentos);
  useEffect(() => { lancamentosRef.current = lancamentos; }, [lancamentos]);

  const adicionar = useCallback((m: Mensagem) => {
    historicoRef.current = [...historicoRef.current, m];
    setHistorico(historicoRef.current);
  }, []);

  const confirmar = useCallback((id: string) => {
    const r = rascunhosRef.current.find((x) => x.id === id);
    if (!r || r.kind === 'cobrar') return;
    setRascunhos((lista) => lista.filter((x) => x.id !== id));
    if (r.kind === 'lancar') {
      adicionarLancamento(paraLancamento(r.draft));
      toast.success('Lançamento salvo');
      return;
    }
    // A conta pode ter mudado na tela depois que a IA preparou (paga ou apagada)
    const atual = lancamentosRef.current.find((l) => l.id === r.conta.id);
    if (!atual || (atual.status !== 'Pendente' && atual.status !== 'Agendado')) {
      toast.error('Essa conta não está mais pendente');
      return;
    }
    if (r.kind === 'pagar') {
      const hoje = dataLocalISO();
      atualizarLancamento({ ...atual, status: statusDoTipo(atual.tipo, true), data: hoje, dataDisplay: dataISOParaBR(hoje) });
      toastComDesfazer(`${atual.categoria} marcado como ${atual.tipo === 'Entrada' ? 'recebido' : 'pago'} hoje`, () => atualizarLancamento(atual));
    } else {
      atualizarLancamento({ ...atual, data: r.data, dataDisplay: dataISOParaBR(r.data) });
      toastComDesfazer(`Vencimento mudou para ${dataISOParaBR(r.data)}`, () => atualizarLancamento(atual));
    }
  }, [adicionarLancamento, atualizarLancamento]);
  const descartar = useCallback((id: string) => setRascunhos((lista) => lista.filter((x) => x.id !== id)), []);

  // UMA voz por conversa, escolhida ao ligar (depois de as vozes do navegador carregarem), para nunca misturar
  const vozDaConversa = useRef<'natural' | 'servidor'>('servidor');
  const vozDoServidor = status.data?.voice === true;

  const prepararFala = useCallback(
    (texto: string, sinal: AbortSignal) =>
      vozDaConversa.current === 'servidor' && vozDoServidor ? sintetizarFala(texto, sinal).catch(() => null) : undefined,
    [vozDoServidor],
  );

  const percorrer = useCallback(async (pagina: PaginaAssistente, passos: string[], sinal: AbortSignal) => {
    const calmo = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTelaCheia(false);
    void navigate(ROTA[pagina]);
    try {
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
    } finally {
      setCursor(null);
      setDestaque(null);
    }
  }, [navigate]);

  const apresentar = useCallback(async (sinal: AbortSignal, mudo: boolean) => {
    const proprio = vozRef.current ? null : new AbortController();
    if (proprio) vozRef.current = proprio;
    const corte = proprio?.signal ?? sinal;
    setChatAberto(false);
    try {
      for (const { pagina, alvo, fala } of APRESENTACAO) {
        if (corte.aborted) break;
        if (!mudo) {
          setModo('falando');
          setLegenda(fala);
        }
        await Promise.all([percorrer(pagina, [alvo], corte), mudo ? undefined : falar(fala, corte, prepararFala(fala, corte))]);
      }
    } catch (erro) {
      if (!corte.aborted) throw erro;
    } finally {
      if (proprio && vozRef.current === proprio) {
        vozRef.current = null;
        setModo('parado');
        setLegenda('');
      }
    }
  }, [percorrer, prepararFala]);

  const executar = useCallback((acoes: AcaoAssistente[], sinal: AbortSignal, mudo = false): Promise<void> => {
    const tema = acoes.find((a) => a.type === 'theme');
    if (tema?.type === 'theme') setTema(tema.theme);
    if (acoes.some((a) => a.type === 'present')) return apresentar(sinal, mudo);
    const novos = acoes.map(paraRascunho).filter((r): r is Rascunho => r !== null);
    if (novos.length) setRascunhos((lista) => [...lista, ...novos]);
    const mostrar = acoes.find((a) => a.type === 'show');
    if (mostrar?.type === 'show') setCartoes(mostrar.cards);
    const ir = acoes.find((a) => a.type === 'navigate');
    if (!ir || ir.type !== 'navigate') return Promise.resolve();
    setChatAberto(false);
    return percorrer(ir.page, ir.steps, sinal);
  }, [apresentar, percorrer, setTema]);

  const perguntar = useCallback(async (texto: string, sinal: AbortSignal) => {
    adicionar({ role: 'user', text: texto });
    setCartoes([]);
    const conversa = historicoRef.current
      .filter((m) => !m.erro)
      .slice(-MAX_MENSAGENS)
      .map((m) => ({ role: m.role, text: m.text.slice(0, 2000) }));
    try {
      const r = await conversar(conversa, paginaRef.current, sinal, conversaIdRef.current);
      if (r.conversationId) {
        conversaIdRef.current = r.conversationId;
        setConversaId(r.conversationId);
      }
      const mostrar = r.actions.find((a) => a.type === 'show');
      adicionar({ role: 'assistant', text: r.reply, ...(mostrar?.type === 'show' && { cartoes: mostrar.cards }) });
      void queryClient.invalidateQueries({ queryKey: ['assistente'] });
      return { resposta: r.reply, apresentando: r.actions.some((a) => a.type === 'present'), passeio: executar(r.actions, sinal) };
    } catch (erro) {
      if (sinal.aborted) throw erro;
      const aviso = mensagemDeErro(erro);
      adicionar({ role: 'assistant', text: aviso, erro: true });
      return { resposta: aviso, apresentando: false, passeio: Promise.resolve() };
    }
  }, [adicionar, executar, queryClient]);

  const falarEmPartes = useCallback(async (texto: string, sinal: AbortSignal, antes: Promise<void> = Promise.resolve()) => {
    const partes = dividirFala(texto);
    const vozes = partes.map((p) => prepararFala(p, sinal));
    await antes;
    for (let i = 0; i < partes.length && !sinal.aborted; i++) await falar(partes[i], sinal, vozes[i]);
  }, [prepararFala]);

  const fillers = status.data?.fillers;
  const fillersProntos = useRef(new Map<string, Blob>());
  const prepararFillers = useCallback((sinal: AbortSignal) => {
    if (vozDaConversa.current !== 'servidor' || !vozDoServidor) return;
    for (const frase of fillers ?? []) {
      if (fillersProntos.current.has(frase)) continue;
      sintetizarFala(frase, sinal).then((audio) => fillersProntos.current.set(frase, audio), () => undefined);
    }
  }, [fillers, vozDoServidor]);
  const enrolar = useCallback(async (sinal: AbortSignal) => {
    if (vozDaConversa.current === 'natural') {
      if (fillers?.length) await falar(fillers[Math.floor(Math.random() * fillers.length)], sinal);
      return;
    }
    const prontas = [...fillersProntos.current];
    if (!prontas.length) return;
    const [frase, audio] = prontas[Math.floor(Math.random() * prontas.length)];
    await falar(frase, sinal, Promise.resolve(audio));
  }, [fillers]);

  const encerrarVoz = useCallback(() => {
    vozRef.current?.abort();
    calar();
  }, []);

  const abrirChat = useCallback((pergunta?: string) => {
    encerrarVoz();
    setChatAberto(true);
    if (pergunta?.trim()) {
      marcarConversa();
      chatRef.current?.abort();
      const controle = new AbortController();
      chatRef.current = controle;
      setPensandoTexto(true);
      destravarAudio();
      void perguntar(pergunta.trim(), controle.signal)
        .then(({ resposta, apresentando }) => {
          if (demoAtiva() && !apresentando && !controle.signal.aborted) void falar(resposta, controle.signal, prepararFala(resposta, controle.signal));
        })
        .catch(() => undefined)
        .finally(() => { if (chatRef.current === controle) setPensandoTexto(false); });
    }
  }, [encerrarVoz, perguntar, prepararFala]);

  const fecharChat = useCallback(() => {
    if (!vozRef.current) calar();
    setChatAberto(false);
  }, []);
  const enviarTexto = useCallback((texto: string) => abrirChat(texto), [abrirChat]);

  const novaConversa = useCallback(() => {
    chatRef.current?.abort();
    setPensandoTexto(false);
    historicoRef.current = [];
    setHistorico([]);
    setCartoes([]);
    conversaIdRef.current = undefined;
    setConversaId(undefined);
  }, []);

  const abrirConversa = useCallback(async (id: string) => {
    chatRef.current?.abort();
    setPensandoTexto(false);
    try {
      const c = await buscarConversa(id);
      historicoRef.current = c.messages.map((m) => ({ role: m.role, text: m.text, ...(m.cards && { cartoes: m.cards }) }));
      setHistorico(historicoRef.current);
      setCartoes([]);
      conversaIdRef.current = c.id;
      setConversaId(c.id);
    } catch (erro) {
      toast.error(mensagemDeErro(erro));
    }
  }, []);

  const conversarAoVivoAgora = useCallback(async (nome: string, sinal: AbortSignal, acordarAte: number, tipo: Reencontro): Promise<boolean> => {
    let sessao;
    try {
      sessao = await iniciarAoVivo(paginaRef.current, sinal);
    } catch {
      return false;
    }
    await esperar(Math.max(0, acordarAte - Date.now()), sinal);
    if (sinal.aborted) return true;
    setModo('cumprimentando');
    setLegenda('');

    // Um minuto sem ninguém falar: desliga, como a voz de antes fazia depois de dois silêncios
    let ultimaAtividade = Date.now();
    const mexeu = () => { ultimaAtividade = Date.now(); };
    const ocioso = setInterval(() => Date.now() - ultimaAtividade > 60_000 && vozRef.current?.abort(), 5000);
    let cartoesDoTurno: CartaoTela[] | undefined;
    let turnoNovo = true;
    let despedir = false;
    let jaEsperavam = new Set(rascunhosRef.current.map((r) => r.id));
    const pedido = pedidoDeOi(nome, tipo, new Date().getHours());

    try {
      await conversarAoVivo(sessao, {
        aoOuvir: (texto) => {
          mexeu();
          if (turnoNovo) { setCartoes([]); turnoNovo = false; }
          setModo('ouvindo');
          setLegenda(texto);
        },
        aoFalar: (texto) => { mexeu(); setModo('falando'); setLegenda(texto); },
        aoPensar: () => { mexeu(); setModo('pensando'); },
        aoEsperar: () => {
          if (despedir) return vozRef.current?.abort();
          setModo('ouvindo');
          setLegenda('');
        },
        aoFerramenta: async (chamada) => {
          mexeu();
          const r = await rodarFerramenta(chamada.name, chamada.args, sinal).catch(() => ({ value: { error: 'Não deu para consultar agora' }, action: undefined }));
          if (r.action) {
            if (r.action.type === 'show') cartoesDoTurno = r.action.cards;
            void executar([r.action], sinal, true);
          }
          return r.value;
        },
        aoTurno: ({ pergunta, resposta }) => {
          mexeu();
          turnoNovo = true;
          adicionar({ role: 'user', text: pergunta });
          adicionar({ role: 'assistant', text: resposta, ...(cartoesDoTurno && { cartoes: cartoesDoTurno }) });
          cartoesDoTurno = undefined;
          // "Sim" confirma o que já esperava antes desta fala (a cobrança é a pessoa quem manda)
          if (CONFIRMA.test(pergunta)) rascunhosRef.current.filter((r) => r.kind !== 'cobrar' && jaEsperavam.has(r.id)).forEach((r) => confirmar(r.id));
          jaEsperavam = new Set(rascunhosRef.current.map((r) => r.id));
          if (ehDespedida(pergunta)) despedir = true;
          salvarTroca(pergunta, resposta, conversaIdRef.current)
            .then(({ conversationId }) => {
              conversaIdRef.current = conversationId;
              setConversaId(conversationId);
              void queryClient.invalidateQueries({ queryKey: ['assistente'] });
            })
            .catch(() => undefined);
        },
      }, sinal, pedido);
    } catch (erro) {
      if (erro instanceof AoVivoIndisponivel) return false;
      throw erro;
    } finally {
      clearInterval(ocioso);
    }
    if (sinal.aborted || despedir) return true;
    toast('A voz ao vivo caiu. Continuo na voz comum.');
    return false;
  }, [adicionar, confirmar, executar, queryClient]);

  const ativarVoz = useCallback(() => {
    if (vozRef.current) { encerrarVoz(); return; }
    const aoVivo = status.data?.live === true;
    if (!ouvirDisponivel() && !aoVivo) {
      toast('Para falar com a Mintyo, use o Chrome ou o Edge. Abri a conversa por texto.');
      abrirChat();
      return;
    }
    const controle = new AbortController();
    vozRef.current = controle;
    const sinal = controle.signal;
    const nome = status.data?.name || preferencias.apelido;
    setCartoes([]);
    setTelaCheia(false);
    destravarAudio();
    somLigar();
    if (!noIOS()) void ligarMicrofone();
    void status.refetch();

    void (async () => {
      try {
        // Primeiro a luz percorre a tela; só depois ela fala. Enquanto isso, escolhe a voz e já prepara o "Oi"
        const inicio = Date.now();
        const tipo = tipoDeReencontro(lerUltimaConversa(), inicio);
        marcarConversa(inicio);
        setModo('acordando');
        const acordar = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 200 : 1450;
        if (aoVivo && (await conversarAoVivoAgora(nome, sinal, inicio + acordar, tipo))) return;
        if (sinal.aborted) return;
        if (!ouvirDisponivel()) {
          toast('A voz não está disponível agora. Abri a conversa por texto.');
          abrirChat();
          return;
        }
        if (falarDisponivel()) await vozesProntas();
        vozDaConversa.current = temVozNatural() && !demoAtiva() ? 'natural' : 'servidor';
        const oi = saudacaoFalada(nome, tipo, new Date().getHours());
        const vozDoOi = prepararFala(oi, sinal);
        prepararFillers(sinal);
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

          if (ehDespedida(texto)) {
            const tchau = nome ? `Até já, ${nome}.` : 'Até já.';
            setModo('falando');
            setLegenda(tchau);
            await falar(tchau, sinal, prepararFala(tchau, sinal));
            break;
          }
          const aConfirmar = rascunhosRef.current.filter((r) => r.kind !== 'cobrar');
          if (aConfirmar.length && CONFIRMA.test(texto)) {
            aConfirmar.forEach((r) => confirmar(r.id));
            const pronto = aConfirmar.every((r) => r.kind === 'lancar') ? 'Pronto, lancei.' : 'Pronto, feito.';
            setModo('falando');
            setLegenda(pronto);
            await falar(pronto, sinal, prepararFala(pronto, sinal));
            continue;
          }

          setModo('pensando');
          setLegenda(texto);
          const pedido = perguntar(texto, sinal);
          const chegou = await Promise.race([pedido.then(() => true), esperar(1000, sinal).then(() => false)]);
          const enrolando = chegou || sinal.aborted ? Promise.resolve() : enrolar(sinal);
          const { resposta, passeio, apresentando } = await pedido;
          if (sinal.aborted) break;
          if (apresentando) {
            await passeio;
            continue;
          }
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
          marcarConversa();
          vozRef.current = null;
          desligarMicrofone();
          somDesligar();
          setModo('parado');
          setLegenda('');
          setCartoes([]);
          setTelaCheia(false);
          setCursor(null);
          setDestaque(null);
        }
      }
    })();
  }, [abrirChat, confirmar, conversarAoVivoAgora, encerrarVoz, enrolar, falarEmPartes, perguntar, prepararFala, prepararFillers, preferencias.apelido, status]);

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
      abrirChat, fecharChat, enviarTexto, ativarVoz, encerrarVoz, conversaId, novaConversa, abrirConversa,
      rascunhos, cartoes, telaCheia, confirmar, descartar, nomeIA: status.data?.assistantName || 'Mintyo', nomePessoa: status.data?.name ?? '', cursor, destaque,
    }),
    [status.data?.enabled, status.data?.assistantName, status.data?.name, modo, legenda, historico, pensandoTexto, chatAberto, abrirChat, fecharChat, enviarTexto, ativarVoz, encerrarVoz, conversaId, novaConversa, abrirConversa, rascunhos, cartoes, telaCheia, confirmar, descartar, cursor, destaque],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useAssistente(): AssistenteValue {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useAssistente precisa estar dentro do AssistenteProvider');
  return valor;
}
