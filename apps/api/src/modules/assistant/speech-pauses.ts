export interface SpeechPart {
  text: string;
  pauseAfterMs: number;
}

const BREATH_MS = 120;
const SENTENCE_MS = 340;
const QUESTION_MS = 420;
const PARAGRAPH_MS = 640;
const MIN_PART_CHARS = 18;
const MAX_PARTS = 8;

/** Uma frase por trecho, com a pausa que uma pessoa faria depois dela */
export function splitForSpeech(text: string): SpeechPart[] {
  const parts: SpeechPart[] = [];
  for (const paragraph of text.split(/\n+/).map((p) => p.trim()).filter(Boolean)) {
    const sentences = paragraph.match(/.+?(?:[.!?…]+(?=\s|$)|$)/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
    for (const sentence of sentences) {
      const last = parts.at(-1);
      if (last && last.pauseAfterMs !== PARAGRAPH_MS && last.text.length < MIN_PART_CHARS) {
        last.text += ` ${sentence}`;
        last.pauseAfterMs = pauseOf(sentence);
      } else if (parts.length >= MAX_PARTS && last && last.pauseAfterMs !== PARAGRAPH_MS) {
        last.text += ` ${sentence}`;
        last.pauseAfterMs = pauseOf(sentence);
      } else {
        parts.push({ text: sentence, pauseAfterMs: pauseOf(sentence) });
      }
    }
    if (parts.length) parts[parts.length - 1].pauseAfterMs = PARAGRAPH_MS;
  }
  if (parts.length) parts[parts.length - 1].pauseAfterMs = 0;
  return parts;
}

const pauseOf = (sentence: string) => (/\?[\s"')]*$/.test(sentence) ? QUESTION_MS : SENTENCE_MS);

const FRAME_BYTES = 288;
const FRAME_MS = 24;
const FRAME_HEADER = Buffer.from([0xff, 0xf3, 0xa4, 0xc4]);

/** Silêncio no mesmo formato do áudio do Edge (MP3 de 24 kHz, 96 kbps, mono): quadros só com o cabeçalho */
export function silence(ms: number): Buffer {
  const frames = Math.round(ms / FRAME_MS);
  return Buffer.concat(Array.from({ length: frames }, () => Buffer.concat([FRAME_HEADER, Buffer.alloc(FRAME_BYTES - FRAME_HEADER.length)])));
}

export function joinWithPauses(audios: readonly Buffer[], parts: readonly SpeechPart[]): Buffer {
  return Buffer.concat([silence(BREATH_MS), ...audios.flatMap((audio, i) => [audio, silence(parts[i].pauseAfterMs)])]);
}
