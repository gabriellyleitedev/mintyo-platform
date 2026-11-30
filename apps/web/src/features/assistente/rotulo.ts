import type { ModoVoz } from './AssistenteContext';

/** O que aparece em cima da legenda: o que ela está fazendo, ou o nome dela */
export const rotuloDoModo = (modo: ModoVoz, nomeIA: string) =>
  modo === 'ouvindo' ? 'Ouvindo' : modo === 'pensando' ? 'Pensando' : modo === 'parado' ? '' : nomeIA;
