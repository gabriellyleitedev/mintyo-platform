export function ehIOS(agente: string, plataforma: string, toques: number): boolean {
  return /iP(?:hone|ad|od)/.test(agente) || (plataforma === 'MacIntel' && toques > 1);
}

export const noIOS = () => typeof navigator !== 'undefined' && ehIOS(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);
