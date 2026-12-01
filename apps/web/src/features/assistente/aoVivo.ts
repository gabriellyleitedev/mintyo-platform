// Voz ao vivo (Gemini Live): o navegador manda o microfone e recebe a voz na mesma conexão, sem esperar a frase acabar
import { contextoDeAudio, fluxoDoMicrofone, ligarMicrofone, vozAoVivo } from './nivel';
import { MicrofoneBloqueado } from './voz';

export interface SessaoAoVivo {
  token: string;
  url: string;
  setup: unknown;
}

export interface ChamadaFerramenta {
  id: string;
  name: string;
  args?: Record<string, unknown>;
}

export interface EventosAoVivo {
  /** O que a pessoa está dizendo (vai crescendo durante a fala) */
  aoOuvir: (texto: string) => void;
  /** O que a IA está dizendo (vai crescendo junto com o áudio) */
  aoFalar: (texto: string) => void;
  aoPensar: () => void;
  /** A IA terminou de falar e o áudio acabou: volta a ouvir */
  aoEsperar: () => void;
  aoFerramenta: (chamada: ChamadaFerramenta) => Promise<unknown>;
  aoTurno: (troca: { pergunta: string; resposta: string }) => void;
}

/** Não deu para começar (sem cota, fora do ar): quem chamou usa a voz de antes */
export class AoVivoIndisponivel extends Error {}

const TAXA_ENVIO = 16_000;
const TAXA_VOZ = 24_000;
/** Pedaços de ~100 ms: pouco atraso sem encher a conexão de mensagens */
const AMOSTRAS_POR_ENVIO = TAXA_ENVIO / 10;

/** Float do microfone (-1 a 1, na taxa do aparelho) para PCM 16 bits na taxa pedida */
export function paraPcm16(entrada: Float32Array, deTaxa: number, paraTaxa = TAXA_ENVIO): Int16Array {
  const passo = deTaxa / paraTaxa;
  const saida = new Int16Array(Math.floor(entrada.length / passo));
  for (let i = 0; i < saida.length; i++) {
    // Média do trecho: evita o chiado de só pular amostras
    const inicio = Math.floor(i * passo), fim = Math.min(entrada.length, Math.floor((i + 1) * passo));
    let soma = 0;
    for (let j = inicio; j < fim; j++) soma += entrada[j];
    const v = Math.max(-1, Math.min(1, soma / Math.max(1, fim - inicio)));
    saida[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  return saida;
}

export function base64DePcm(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let texto = '';
  for (let i = 0; i < bytes.length; i += 0x8000) texto += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(texto);
}

/** PCM 16 bits (little-endian) em base64 para float, pronto para tocar */
export function floatDeBase64(b64: string): Float32Array<ArrayBuffer> {
  const bin = atob(b64);
  const dados = new DataView(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) dados.setUint8(i, bin.charCodeAt(i));
  const saida = new Float32Array(Math.floor(bin.length / 2));
  for (let i = 0; i < saida.length; i++) saida[i] = dados.getInt16(i * 2, true) / 0x8000;
  return saida;
}

// Junta o áudio do microfone em blocos e entrega à página (roda fora da thread da tela)
const PROCESSADOR = `registerProcessor('mintyo-microfone', class extends AudioWorkletProcessor {
  process(entradas) { const canal = entradas[0] && entradas[0][0]; if (canal) this.port.postMessage(canal.slice(0)); return true; }
});`;

interface MensagemServidor {
  setupComplete?: object;
  serverContent?: {
    modelTurn?: { parts?: { inlineData?: { data: string; mimeType?: string } }[] };
    inputTranscription?: { text?: string };
    outputTranscription?: { text?: string };
    interrupted?: boolean;
    turnComplete?: boolean;
  };
  toolCall?: { functionCalls?: ChamadaFerramenta[] };
  goAway?: object;
}

const lerMensagem = async (dado: unknown): Promise<MensagemServidor> =>
  JSON.parse(typeof dado === 'string' ? dado : await (dado as Blob).text()) as MensagemServidor;

/**
 * Conversa até o sinal ser abortado, a conexão cair ou o provedor pedir para encerrar.
 * Falha antes de a sessão abrir vira AoVivoIndisponivel (a tela cai na voz de antes).
 */
export async function conversarAoVivo(sessao: SessaoAoVivo, eventos: EventosAoVivo, sinal: AbortSignal, saudacao: string): Promise<void> {
  await ligarMicrofone();
  const microfone = fluxoDoMicrofone();
  if (!microfone) throw new MicrofoneBloqueado('Libere o microfone para falar com a Mintyo.');

  const ctx = contextoDeAudio();
  await ctx.resume();
  const ws = new WebSocket(`${sessao.url}?access_token=${encodeURIComponent(sessao.token)}`);
  const enviar = (m: unknown) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(m));

  // 1) Abre e espera a configuração ser aceita
  await new Promise<void>((resolve, reject) => {
    const desistir = setTimeout(() => reject(new AoVivoIndisponivel('A voz ao vivo demorou para responder')), 8000);
    ws.onopen = () => enviar({ setup: sessao.setup });
    ws.onerror = () => reject(new AoVivoIndisponivel('A voz ao vivo não conectou'));
    ws.onclose = () => reject(new AoVivoIndisponivel('A voz ao vivo recusou a conexão'));
    ws.onmessage = (e) => void lerMensagem(e.data).then((m) => m.setupComplete && (clearTimeout(desistir), resolve()));
    sinal.addEventListener('abort', () => { clearTimeout(desistir); resolve(); }, { once: true });
  }).catch((erro: unknown) => {
    ws.close();
    throw erro;
  });
  if (sinal.aborted) return ws.close();

  // 2) Voz da IA: cada pedaço entra na fila logo depois do anterior
  const saida = vozAoVivo(true)!;
  let proximo = 0;
  const tocando = new Set<AudioBufferSourceNode>();
  let fimDoTurno = false;
  const talvezEsperar = () => fimDoTurno && tocando.size === 0 && eventos.aoEsperar();
  const tocar = (b64: string) => {
    const amostras = floatDeBase64(b64);
    if (!amostras.length) return;
    const buffer = ctx.createBuffer(1, amostras.length, TAXA_VOZ);
    buffer.copyToChannel(amostras, 0);
    const fonte = ctx.createBufferSource();
    fonte.buffer = buffer;
    fonte.connect(saida);
    proximo = Math.max(proximo, ctx.currentTime + 0.03);
    fonte.start(proximo);
    proximo += buffer.duration;
    tocando.add(fonte);
    fonte.onended = () => { tocando.delete(fonte); talvezEsperar(); };
  };
  const calar = () => {
    tocando.forEach((f) => { f.onended = null; f.stop(); });
    tocando.clear();
    proximo = 0;
  };

  // 3) Microfone: blocos de ~100 ms em PCM 16 kHz
  const url = URL.createObjectURL(new Blob([PROCESSADOR], { type: 'text/javascript' }));
  await ctx.audioWorklet.addModule(url);
  URL.revokeObjectURL(url);
  const fonteMic = ctx.createMediaStreamSource(microfone);
  const processador = new AudioWorkletNode(ctx, 'mintyo-microfone');
  fonteMic.connect(processador);
  let acumulado = new Int16Array(0);
  processador.port.onmessage = (e: MessageEvent<Float32Array>) => {
    const pcm = paraPcm16(e.data, ctx.sampleRate);
    const junto = new Int16Array(acumulado.length + pcm.length);
    junto.set(acumulado);
    junto.set(pcm, acumulado.length);
    acumulado = junto;
    if (acumulado.length < AMOSTRAS_POR_ENVIO) return;
    enviar({ realtimeInput: { audio: { data: base64DePcm(acumulado), mimeType: `audio/pcm;rate=${TAXA_ENVIO}` } } });
    acumulado = new Int16Array(0);
  };

  // 4) A conversa
  let pergunta = '', resposta = '', saudando = true, encerrar = false;
  await new Promise<void>((resolve) => {
    const fechar = () => resolve();
    ws.onclose = fechar;
    ws.onerror = fechar;
    sinal.addEventListener('abort', fechar, { once: true });
    ws.onmessage = (e) => void lerMensagem(e.data).then(async (m) => {
      const c = m.serverContent;
      if (m.goAway) encerrar = true;
      if (m.toolCall?.functionCalls?.length) {
        eventos.aoPensar();
        const respostas = await Promise.all(
          m.toolCall.functionCalls.map(async (f) => ({ id: f.id, name: f.name, response: { result: await eventos.aoFerramenta(f) } })),
        );
        enviar({ toolResponse: { functionResponses: respostas } });
      }
      if (!c) return;
      if (c.interrupted) calar();
      if (c.inputTranscription?.text) {
        pergunta += c.inputTranscription.text;
        fimDoTurno = false;
        eventos.aoOuvir(pergunta.trim());
      }
      if (c.outputTranscription?.text) {
        resposta += c.outputTranscription.text;
        eventos.aoFalar(resposta.trim());
      }
      for (const p of c.modelTurn?.parts ?? []) if (p.inlineData?.data) { fimDoTurno = false; tocar(p.inlineData.data); }
      if (c.turnComplete) {
        if (!saudando && pergunta.trim() && resposta.trim()) eventos.aoTurno({ pergunta: pergunta.trim(), resposta: resposta.trim() });
        saudando = false;
        pergunta = '';
        resposta = '';
        fimDoTurno = true;
        talvezEsperar();
        if (encerrar) resolve();
      }
    });
    // Ela começa: a saudação é um pedido, não entra no histórico
    enviar({ clientContent: { turns: [{ role: 'user', parts: [{ text: saudacao }] }], turnComplete: true } });
  });

  // Fim: solta o microfone para a IA, cala a voz e fecha a conexão
  processador.port.onmessage = null;
  fonteMic.disconnect();
  processador.disconnect();
  calar();
  vozAoVivo(false);
  if (ws.readyState === WebSocket.OPEN) ws.close();
}
