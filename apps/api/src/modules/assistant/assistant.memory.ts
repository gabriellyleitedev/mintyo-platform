import { cleanName } from '../../common/text/normalize-name.js';

export const MAX_MEMORIES = 30;
export const MAX_MEMORY_LENGTH = 200;
const MAX_NAME_LENGTH = 30;

export const MEMORY_KINDS = ['call_me', 'my_name', 'fact'] as const;
export type MemoryKind = (typeof MEMORY_KINDS)[number];

const SENSITIVE = [
  /\d{3}\.?\d{3}\.?\d{3}-?\d{2}/,
  /\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/,
  /(?:\d[ -]?){13,19}/,
  /\b(senha|password|token|cvv|pin)\b/i,
];

export function cleanMemoryName(value: string): string | null {
  const name = cleanName(value);
  return name.length >= 1 && name.length <= MAX_NAME_LENGTH && /^[\p{L}][\p{L} '-]*$/u.test(name) ? name : null;
}

export function memoryProblem(text: string): string | null {
  const content = text.trim();
  if (content.length < 3) return 'Anotação curta demais';
  if (content.length > MAX_MEMORY_LENGTH) return `Anotação longa demais (até ${MAX_MEMORY_LENGTH} letras)`;
  if (SENSITIVE.some((p) => p.test(content))) return 'Não guardo documentos, cartões nem senhas';
  return null;
}

export const sameMemory = (a: string, b: string) => {
  const simple = (t: string) => t.toLocaleLowerCase('pt-BR').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return simple(a) === simple(b);
};
