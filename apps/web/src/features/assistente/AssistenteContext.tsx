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
import { desligarMicrofone, ligarMicrofone } from './nivel';
import { somDesligar, somLigar } from './som';
import { calar, dividirFala, falar, falarDisponivel, MicrofoneBloqueado, ouvir, ouvirDisponivel, temVozNatural, vozesProntas } from './voz';

export type ModoVoz = 'parado' | 'acordando' | 'cumprimentando' | 'ouvindo' | 'pensando' | 'falando';

export interface Mensagem {
  role: 'user' | 'assistant';
  text: string;
  /** Aviso de falha: aparece na conversa, mas não volta para a IA */
  erro?: boolean;
  /** Cards que ela trouxe junto da resposta */
  cartoes?: CartaoTela[];
}

/** O que a IA preparou e espera a pessoa: lançar, marcar como pago, adiar ou cobrar */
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
  /** undefined enquanto a API não respondeu */
  ligado: boolean | undefined;
  modo: ModoVoz;
  /** O que está sendo ouvido ou falado agora */
  legenda: string;
  historico: Mensagem[];
  pensandoTexto: boolean;
  chatAberto: boolean;
  abrirChat: (pergunta?: string) => void;
  /** Conversa salva que está aberta (undefined = nova, ainda sem nada salvo) */
  conversaId: string | undefined;
  novaConversa: () => void;
  abrirConversa: (id: string) => Promise<void>;
  fecharChat: () => void;
  enviarTexto: (texto: string) => void;
  ativarVoz: () => void;
  encerrarVoz: () => void;
  rascunhos: Rascunho[];
  /** Cards na tela da conversa por voz */
  cartoes: CartaoTela[];
  /** Voz em tela cheia com o globo: só quando começa na Central da IA e até ela ir mostrar uma página */
  telaCheia: boolean;
  confirmar: (id: string) => void;
  descartar: (id: string) => void;
  /** Como a pessoa chama a IA ("Mi"); sem nome dado, Mintyo */
  nomeIA: string;
  /** Como a IA chama a pessoa (apelido da conta) */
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
// A Central da IA virou a tela Hoje: o endereço dela é o da Hoje
const PAGINA = Object.fromEntries(Object.entries(ROTA).filter(([p]) => p !== 'ai_center').map(([p, r]) => [r, p])) as Record<string, PaginaAssistente>;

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

  // A conversa por voz roda num laço longo: lê sempre o valor atual pelas refs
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
      // Pagou agora: a data passa a ser hoje, como nas outras telas
      const hoje = dataLocalISO();
      atualizarLancamento({ ...atual, status: statusDoTipo(atual.tipo, true), data: hoje, dataDisplay: dataISOParaBR(hoje) });
      toastComDesfazer(`${atual.categoria} marcado como ${atual.tipo === 'Entrada' ? 'recebido' : 'pago'} hoje`, () => atualizarLancamento(atual));
    } else {
      atualizarLancamento({ ...atual, data: r.data, dataDisplay: dataISOParaBR(r.data) });
      toastComDesfazer(`Vencimento mudou para ${dataISOParaBR(r.data)}`, () => atualizarLancamento(atual));
    }
  }, [adicionarLancamento, atualizarLancamento]);
  const descartar = useCallback((id: string) => setRascunhos((lista) => lista.filter((x) => x.id !== id)), []);

  // Vai até a tela e "usa" como uma pessoa: rola até cada ponto, mostra e toca nos botões.
  const percorrer = useCallback(async (pagina: PaginaAssistente, passos: string[], sinal: AbortSignal) => {
    const calmo = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Foi mostrar uma página: a conversa segue na ilha até o fim, com a página à vista
    setTelaCheia(false);
    void navigate(ROTA[pagina]);
    try {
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
    } finally {
      setCursor(null);
      setDestaque(null);
    }
  }, [navigate]);

  const executar = useCallback((acoes: AcaoAssistente[], sinal: AbortSignal): Promise<void> => {
    const novos = acoes.map(paraRascunho).filter((r): r is Rascunho => r !== null);
    if (novos.length) setRascunhos((lista) => [...lista, ...novos]);
    const mostrar = acoes.find((a) => a.type === 'show');
    if (mostrar?.type === 'show') setCartoes(mostrar.cards);
    const ir = acoes.find((a) => a.type === 'navigate');
    if (!ir || ir.type !== 'navigate') return Promise.resolve();
    setChatAberto(false);
    return percorrer(ir.page, ir.steps, sinal);
  }, [percorrer]);

  const perguntar = useCallback(async (texto: string, sinal: AbortSignal) => {
    adicionar({ role: 'user', text: texto });
    // Pergunta nova: os cards da anterior saem; a resposta traz os dela, se precisar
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
      // Ela pode ter guardado algo (um nome, uma anotação): nome e memória atualizam na tela
      void queryClient.invalidateQueries({ queryKey: ['assistente'] });
      return { resposta: r.reply, passeio: executar(r.actions, sinal) };
    } catch (erro) {
      if (sinal.aborted) throw erro;
      const aviso = mensagemDeErro(erro);
      adicionar({ role: 'assistant', text: aviso, erro: true });
      return { resposta: aviso, passeio: Promise.resolve() };
    }
  }, [adicionar, executar, queryClient]);

  // UMA voz por conversa, escolhida ao ligar (depois de as vozes do navegador carregarem), para nunca misturar
  const vozDaConversa = useRef<'natural' | 'servidor'>('servidor');
  const vozDoServidor = status.data?.voice === true;

  // Pede a voz do servidor já (enquanto a luz acende ou a resposta aparece); undefined = voz natural do navegador
  const prepararFala = useCallback(
    (texto: string, sinal: AbortSignal) =>
      vozDaConversa.current === 'servidor' && vozDoServidor ? sintetizarFala(texto, sinal).catch(() => null) : undefined,
    [vozDoServidor],
  );

  // Fala em partes
  const falarEmPartes = useCallback(async (texto: string, sinal: AbortSignal, antes: Promise<void> = Promise.resolve()) => {
    const partes = dividirFala(texto);
    const vozes = partes.map((p) => prepararFala(p, sinal));
    await antes;
    for (let i = 0; i < partes.length && !sinal.aborted; i++) await falar(partes[i], sinal, vozes[i]);
  }, [prepararFala]);

  // "Hum, deixa eu ver." enquanto a resposta chega, como uma pessoa faria.
  // Com a voz do servidor, as frases são preparadas ao ligar (o servidor guarda e não gasta cota de novo).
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
    // Voz do servidor: só uma frase que já está pronta (nunca trocar de voz no meio da conversa)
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

  // Começa do zero: a próxima pergunta abre uma conversa nova no histórico
  const novaConversa = useCallback(() => {
    chatRef.current?.abort();
    setPensandoTexto(false);
    historicoRef.current = [];
    setHistorico([]);
    setCartoes([]);
    conversaIdRef.current = undefined;
    setConversaId(undefined);
  }, []);

  // Volta numa conversa antiga: as mensagens (com os cards) voltam e a próxima pergunta continua nela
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

  // Voz ao vivo: ela ouve e fala na mesma conexão. Devolve false se não abriu (sem cota, fora do ar): segue a voz de antes
  const conversarAoVivoAgora = useCallback(async (nome: string, sinal: AbortSignal, acordarAte: number): Promise<boolean> => {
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
    const pedidoDeOi = `[A pessoa acabou de ligar a voz. Cumprimente ${nome || 'a pessoa'} pelo nome numa frase curta e pergunte como pode ajudar.]`;

    try {
      await conversarAoVivo(sessao, {
        aoOuvir: (texto) => {
          mexeu();
          // Pergunta nova: os cards da anterior saem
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
            void executar([r.action], sinal);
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
          if (DESPEDIDA.test(pergunta)) despedir = true;
          salvarTroca(pergunta, resposta, conversaIdRef.current)
            .then(({ conversationId }) => {
              conversaIdRef.current = conversationId;
              setConversaId(conversationId);
              void queryClient.invalidateQueries({ queryKey: ['assistente'] });
            })
            .catch(() => undefined);
        },
      }, sinal, pedidoDeOi);
    } catch (erro) {
      if (erro instanceof AoVivoIndisponivel) return false;
      throw erro;
    } finally {
      clearInterval(ocioso);
    }
    return true;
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
    // O apelido da conta (o mesmo que ela usa nas respostas); sem ele, o do navegador
    const nome = status.data?.name || preferencias.apelido;
    // Conversa nova começa sem os cards da conversa por texto
    setCartoes([]);
    setTelaCheia(paginaRef.current === 'overview');
    somLigar();
    void ligarMicrofone();
    // Acorda a API enquanto cumprimenta (a grátis dorme e leva alguns segundos)
    void status.refetch();

    void (async () => {
      try {
        // Primeiro a luz percorre a tela; só depois ela fala. Enquanto isso, escolhe a voz e já prepara o "Oi"
        const inicio = Date.now();
        setModo('acordando');
        const acordar = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 200 : 1450;
        if (aoVivo && (await conversarAoVivoAgora(nome, sinal, inicio + acordar))) return;
        if (sinal.aborted) return;
        // Sem a voz ao vivo e sem reconhecimento de fala no navegador: segue por texto
        if (!ouvirDisponivel()) {
          toast('A voz não está disponível agora. Abri a conversa por texto.');
          abrirChat();
          return;
        }
        if (falarDisponivel()) await vozesProntas();
        vozDaConversa.current = temVozNatural() ? 'natural' : 'servidor';
        const oi = saudacao(nome);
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

          if (DESPEDIDA.test(texto)) {
            const tchau = nome ? `Até já, ${nome}.` : 'Até já.';
            setModo('falando');
            setLegenda(tchau);
            await falar(tchau, sinal, prepararFala(tchau, sinal));
            break;
          }
          // A cobrança não entra: quem abre o WhatsApp é a pessoa, tocando no card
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
          setCartoes([]);
          setTelaCheia(false);
          setCursor(null);
          setDestaque(null);
        }
      }
    })();
  }, [abrirChat, confirmar, conversarAoVivoAgora, encerrarVoz, enrolar, falarEmPartes, perguntar, prepararFala, prepararFillers, preferencias.apelido, status]);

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
