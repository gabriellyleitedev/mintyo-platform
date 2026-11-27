import { pulsar, tocarVoz } from './nivel';

// Voz do Assistente com o que o navegador já tem (grátis): ouvir (reconhecimento de fala) e falar (síntese).

// O TypeScript traz os eventos, mas não a classe (o Chrome ainda usa o nome webkitSpeechRecognition).
interface Reconhecimento {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEvent) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}

type Construtor = new () => Reconhecimento;

function construtor(): Construtor | null {
  const w = window as unknown as { SpeechRecognition?: Construtor; webkitSpeechRecognition?: Construtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const ouvirDisponivel = () => typeof window !== 'undefined' && construtor() !== null;

export class MicrofoneBloqueado extends Error {}

/** Ouve uma frase. Devolve '' se a pessoa não falou nada. */
export function ouvir(aoParcial: (texto: string) => void, sinal: AbortSignal): Promise<string> {
  const Reconhecimento = construtor();
  if (!Reconhecimento) return Promise.resolve('');
  return new Promise((resolve, reject) => {
    const r = new Reconhecimento();
    r.lang = 'pt-BR';
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    let final = '';

    r.onresult = (e) => {
      let parcial = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const trecho = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += trecho;
        else parcial += trecho;
      }
      aoParcial((final + parcial).trim());
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') reject(new MicrofoneBloqueado('Libere o microfone para a Treeyo no navegador'));
    };
    r.onend = () => resolve(final.trim());
    sinal.addEventListener('abort', () => r.abort(), { once: true });
    r.start();
  });
}

// Só as vozes "Natural" (Edge): as outras do navegador soam robóticas e ela não quer.
function melhorVoz(): SpeechSynthesisVoice | null {
  const vozes = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('pt-br'));
  return vozes.find((v) => /natural/i.test(v.name) && /francisca|thalita/i.test(v.name)) ?? vozes.find((v) => /natural/i.test(v.name)) ?? null;
}

/** O navegador tem voz brasileira natural (Edge: Francisca/Thalita)? Ela é instantânea, ilimitada e grátis. */
export function temVozNatural(): boolean {
  if (!falarDisponivel()) return false;
  return speechSynthesis.getVoices().some((v) => v.lang.replace('_', '-').toLowerCase().startsWith('pt-br') && /natural/i.test(v.name));
}

// As vozes chegam depois do carregamento da página no Chrome.
export function vozesProntas(): Promise<void> {
  if (speechSynthesis.getVoices().length) return Promise.resolve();
  return new Promise((resolve) => {
    const pronto = () => resolve();
    speechSynthesis.addEventListener('voiceschanged', pronto, { once: true });
    setTimeout(pronto, 1500);
  });
}

export const falarDisponivel = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/**
 * Fala o texto e espera terminar. Com `audio` (a voz realista do servidor, já pedida), toca esse áudio;
 * se ele não vier, usa a voz NATURAL do navegador (Edge), frase por frase (falas longas são cortadas no meio).
 * Sem voz natural (Chrome), não fala com voz robótica: a resposta fica escrita na tela pelo tempo de leitura.
 */
export async function falar(texto: string, sinal: AbortSignal, audio?: Promise<Blob | null>): Promise<void> {
  if (!texto.trim() || sinal.aborted) return;
  const arquivo = audio ? await audio.catch(() => null) : null;
  if (sinal.aborted) return;
  if (arquivo) {
    try {
      await tocarVoz(arquivo, sinal);
      return;
    } catch {
      // Áudio não tocou: segue sem ele
    }
  }
  if (falarDisponivel()) await vozesProntas();
  if (!falarDisponivel() || !temVozNatural()) return tempoDeLeitura(texto, sinal);
  const voz = melhorVoz();
  const frases = texto.match(/[^.!?]+[.!?]*/g) ?? [texto];
  sinal.addEventListener('abort', () => speechSynthesis.cancel(), { once: true });

  for (const frase of frases) {
    if (sinal.aborted) return;
    await new Promise<void>((resolve) => {
      const fala = new SpeechSynthesisUtterance(frase.trim());
      fala.lang = 'pt-BR';
      if (voz) fala.voice = voz;
      fala.rate = 1.05;
      // Cada palavra acende a luz da borda
      fala.onstart = () => pulsar(0.9);
      fala.onboundary = () => pulsar(0.6 + Math.random() * 0.4);
      fala.onend = () => resolve();
      fala.onerror = () => resolve();
      speechSynthesis.speak(fala);
    });
  }
}

/**
 * Resposta longa: separa a primeira frase do resto, que fica pronta antes e a Treeyo já começa a falar.
 * Curta fica inteira: cada parte gasta uma fala da cota (3 por minuto no grátis).
 */
export function dividirFala(texto: string): string[] {
  if (texto.length < 180) return [texto];
  const corte = /[.!?](\s|$)/.exec(texto);
  if (!corte) return [texto];
  const primeira = texto.slice(0, corte.index + 1).trim();
  const resto = texto.slice(corte.index + 1).trim();
  return resto && primeira.length >= 12 ? [primeira, resto] : [texto];
}

// Em silêncio: dá tempo de ler a resposta na ilha antes de voltar a ouvir (cerca de 3 palavras por segundo)
function tempoDeLeitura(texto: string, sinal: AbortSignal): Promise<void> {
  const ms = Math.min(9000, Math.max(1500, texto.length * 55));
  return new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    sinal.addEventListener('abort', () => { clearTimeout(t); resolve(); }, { once: true });
  });
}

export function calar() {
  if (falarDisponivel()) speechSynthesis.cancel();
}
