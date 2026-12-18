export const ABERTURA_SITE = '@mintyo:abertura-site';
export const ABERTURA_PAINEL = '@mintyo:abertura-painel';

export const jaMostrou = (chave: string): boolean => {
  try { return sessionStorage.getItem(chave) === '1'; } catch { return true; }
};

export const marcarMostrou = (chave: string): void => {
  try { sessionStorage.setItem(chave, '1'); } catch { /* sem sessionStorage: sem abertura */ }
};

export const esquecerAbertura = (chave: string): void => {
  try { sessionStorage.removeItem(chave); } catch { /* sem sessionStorage: sem abertura */ }
};
