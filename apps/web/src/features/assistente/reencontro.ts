import { STORAGE_KEYS, lerStorage, salvarStorage } from '@/utils/storage';

export type Reencontro = 'primeira' | 'depois' | 'agora';

const MINUTO = 60_000;

export function tipoDeReencontro(ultima: number | null, agora: number): Reencontro {
  if (ultima === null || ultima > agora) return 'primeira';
  const passou = agora - ultima;
  if (passou < 30 * MINUTO) return 'agora';
  const mesmoDia = new Date(ultima).toDateString() === new Date(agora).toDateString();
  return mesmoDia && passou < 6 * 60 * MINUTO ? 'depois' : 'primeira';
}

export const lerUltimaConversa = (): number | null =>
  lerStorage(STORAGE_KEYS.ultimaConversa, null, (dados) => (typeof dados === 'number' && Number.isFinite(dados) ? dados : null));

export const marcarConversa = (agora = Date.now()) => salvarStorage(STORAGE_KEYS.ultimaConversa, agora);

export function periodoDoDia(hora: number): string {
  return hora < 5 ? 'Boa madrugada' : hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
}

const escolher = <T>(lista: readonly T[], sorteio: () => number): T => lista[Math.floor(sorteio() * lista.length)];

export function saudacaoFalada(nome: string, tipo: Reencontro, hora: number, sorteio: () => number = Math.random): string {
  if (tipo === 'agora') return escolher(['Diga.', 'Pode falar.', 'Estou aqui.', 'Me conta.'], sorteio);
  if (tipo === 'depois') return `Oi de novo${nome ? `, ${nome}` : ''}! ${escolher(['Em que posso ajudar?', 'O que você precisa?'], sorteio)}`;
  const oi = `${periodoDoDia(hora)}${nome ? `, ${nome}` : ''}!`;
  return `${oi} ${escolher(['Como posso te ajudar?', 'Tudo bem? Em que posso ajudar?'], sorteio)}`;
}

export function pedidoDeOi(nome: string, tipo: Reencontro, hora: number): string {
  const quem = nome || 'a pessoa';
  if (tipo === 'agora') return '[A pessoa ligou a voz de novo logo depois de falar com você. Não cumprimente de novo nem diga o nome. Diga só algo bem curto, como "diga" ou "pode falar", e espere.]';
  if (tipo === 'depois') return `[A pessoa ligou a voz de novo, e vocês já conversaram hoje. Não diga bom dia, boa tarde nem boa noite. Diga algo curto como "oi de novo" e pergunte em que pode ajudar ${quem}.]`;
  return `[A pessoa acabou de ligar a voz e é a primeira conversa de agora. Cumprimente ${quem} pelo nome, com o cumprimento certo para o horário (${periodoDoDia(hora).toLowerCase()}), e pergunte como pode ajudar, numa frase curta.]`;
}
