import type { ModoVoz } from './AssistenteContext';

export const rotuloDoModo = (modo: ModoVoz, nomeIA: string) =>
  modo === 'ouvindo' ? 'Ouvindo' : modo === 'pensando' ? 'Pensando' : modo === 'parado' ? '' : nomeIA;
