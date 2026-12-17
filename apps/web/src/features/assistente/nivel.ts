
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
let ondas: { inicio: number; forca: number }[] = [];

const audio = () => (contexto ??= new AudioContext());

let elementoVoz: HTMLAudioElement | null = null;
let fonteVoz: MediaElementAudioSourceNode | null = null;
const SILENCIO = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';

/** No iPhone o áudio só destrava dentro do toque: chamar direto no clique, antes de qualquer espera */
export function destravarAudio() {
  void audio().resume().catch(() => undefined);
  if (elementoVoz) return;
  elementoVoz = new Audio();
  elementoVoz.src = SILENCIO;
  void elementoVoz.play().catch(() => undefined);
}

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

export function pulsar(forca = 0.8) {
  pico = Math.max(pico, Math.min(1, forca));
  ondas.push({ inicio: performance.now(), forca: Math.min(1, forca) });
  if (ondas.length > 12) ondas = ondas.slice(-12);
}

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

export function lerNivel(): number {
  pico *= 0.9;
  const fonte = vozIa ?? microfone;
  if (fonte) pico = Math.max(pico, volumeDe(fonte));
  return pico;
}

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

export async function tocarVoz(arquivo: Blob, sinal: AbortSignal): Promise<void> {
  const url = URL.createObjectURL(arquivo);
  const el = (elementoVoz ??= new Audio());
  el.src = url;
  const ouvido = criarOuvido();
  const fonte = (fonteVoz ??= audio().createMediaElementSource(el));
  fonte.connect(ouvido.analisador).connect(audio().destination);
  try {
    if (audio().state === 'suspended') await Promise.race([audio().resume(), new Promise<void>((pronto) => setTimeout(pronto, 1500))]);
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

export const fluxoDoMicrofone = () => fluxo;

export const contextoDeAudio = () => audio();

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
