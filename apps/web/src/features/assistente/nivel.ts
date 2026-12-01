// O que a luz da borda "ouve": a voz de quem fala no microfone e a voz da Mintyo tocando

interface Ouvido {
  analisador: AnalyserNode;
  tempo: Uint8Array<ArrayBuffer>;
  espectro: Uint8Array<ArrayBuffer>;
}

let pico = 0;
let contexto: AudioContext | null = null;
let fluxo: MediaStream | null = null;
let microfone: Ouvido | null = null;
let vozIa: Ouvido | null = null;
// Voz do navegador (não dá para ler o som): cada palavra solta uma onda que anda pelas faixas
let ondas: { inicio: number; forca: number }[] = [];

const audio = () => (contexto ??= new AudioContext());

function criarOuvido(): Ouvido {
  const analisador = audio().createAnalyser();
  analisador.fftSize = 512;
  analisador.smoothingTimeConstant = 0.6;
  return {
    analisador,
    tempo: new Uint8Array(new ArrayBuffer(analisador.fftSize)),
    espectro: new Uint8Array(new ArrayBuffer(analisador.frequencyBinCount)),
  };
}

/** Um empurrão na luz (ex.: cada palavra da voz do navegador) */
export function pulsar(forca = 0.8) {
  pico = Math.max(pico, Math.min(1, forca));
  ondas.push({ inicio: performance.now(), forca: Math.min(1, forca) });
  if (ondas.length > 12) ondas = ondas.slice(-12);
}

// Faixas de tom da voz (80 Hz a 3 kHz), do grave ao agudo
function faixasDe(o: Ouvido, quantas: number): number[] {
  o.analisador.getByteFrequencyData(o.espectro);
  const hzPorPosicao = audio().sampleRate / o.analisador.fftSize;
  const de = Math.floor(80 / hzPorPosicao), ate = Math.ceil(3000 / hzPorPosicao);
  const porFaixa = Math.max(1, Math.floor((ate - de) / quantas));
  return Array.from({ length: quantas }, (_, f) => {
    let soma = 0;
    for (let i = 0; i < porFaixa; i++) soma += o.espectro[de + f * porFaixa + i] ?? 0;
    return Math.min(1, Math.max(0, (soma / porFaixa - 90) / 120));
  });
}

function volumeDe(o: Ouvido): number {
  o.analisador.getByteTimeDomainData(o.tempo);
  let soma = 0;
  for (const v of o.tempo) soma += ((v - 128) / 128) ** 2;
  return Math.min(1, Math.sqrt(soma / o.tempo.length) * 6);
}

/** Força de cada faixa (0 a 1), do grave ao agudo: do microfone enquanto ouve; da voz da Mintyo enquanto fala */
export function lerFaixas(quantas: number, deMicrofone: boolean): number[] {
  const fonte = deMicrofone ? microfone : vozIa;
  if (fonte) return faixasDe(fonte, quantas);
  const faixas = new Array<number>(quantas).fill(0);
  if (deMicrofone) return faixas;
  const agora = performance.now();
  ondas = ondas.filter((o) => agora - o.inicio < 900);
  for (const o of ondas) {
    const andou = (agora - o.inicio) / 900;
    const centro = andou * (quantas - 1);
    for (let f = 0; f < quantas; f++) {
      const perto = Math.max(0, 1 - Math.abs(f - centro) / 1.6);
      faixas[f] = Math.min(1, faixas[f] + perto * o.forca * (1 - andou * 0.6));
    }
  }
  return faixas;
}

/** Nível geral: a voz que estiver soando, ou o último empurrão caindo aos poucos */
export function lerNivel(): number {
  pico *= 0.9;
  const fonte = vozIa ?? microfone;
  if (fonte) pico = Math.max(pico, volumeDe(fonte));
  return pico;
}

/** Escuta o volume do microfone (só o volume: o áudio não vai para lugar nenhum). Sem permissão, segue sem. */
export async function ligarMicrofone() {
  if (microfone || !navigator.mediaDevices?.getUserMedia) return;
  try {
    fluxo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const ouvido = criarOuvido();
    audio().createMediaStreamSource(fluxo).connect(ouvido.analisador);
    microfone = ouvido;
  } catch {
    fluxo?.getTracks().forEach((t) => t.stop());
    fluxo = null;
  }
}

/** Toca a voz da Mintyo passando pelo "ouvido" da luz; termina quando o áudio acaba ou é interrompido. */
export async function tocarVoz(arquivo: Blob, sinal: AbortSignal): Promise<void> {
  const url = URL.createObjectURL(arquivo);
  const el = new Audio(url);
  const ouvido = criarOuvido();
  const fonte = audio().createMediaElementSource(el);
  fonte.connect(ouvido.analisador).connect(audio().destination);
  try {
    if (audio().state === 'suspended') await audio().resume();
    vozIa = ouvido;
    await new Promise<void>((resolve, reject) => {
      el.onended = () => resolve();
      el.onerror = () => reject(new Error('áudio inválido'));
      sinal.addEventListener('abort', () => { el.pause(); resolve(); }, { once: true });
      el.play().catch(reject);
    });
  } finally {
    if (vozIa === ouvido) vozIa = null;
    fonte.disconnect();
    URL.revokeObjectURL(url);
  }
}

export function desligarMicrofone() {
  fluxo?.getTracks().forEach((t) => t.stop());
  fluxo = null;
  microfone = null;
  vozIa = null;
  ondas = [];
  pico = 0;
}

/** O microfone já ligado (a voz ao vivo manda o mesmo áudio para a IA) */
export const fluxoDoMicrofone = () => fluxo;

/** Contexto de áudio da página (o mesmo da luz) */
export const contextoDeAudio = () => audio();

/** Entrada da voz ao vivo: o que tocar aqui sai no alto-falante e mexe a luz; null solta */
export function vozAoVivo(ligar: boolean): AudioNode | null {
  if (!ligar) {
    vozIa?.analisador.disconnect();
    vozIa = null;
    return null;
  }
  const ouvido = criarOuvido();
  ouvido.analisador.connect(audio().destination);
  vozIa = ouvido;
  return ouvido.analisador;
}
