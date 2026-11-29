// Ajuda visual das telas de acesso. Quem aceita ou recusa os dados é a API.

/** Tira acentos e deixa minúsculo: "José" -> "jose" */
const normalizar = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// ---------- nome ----------

/** Nome ou sobrenome: 2+ letras, aceita acento, espaço, hífen e apóstrofo */
export function nomeValido(v: string): boolean {
  const t = v.trim();
  return t.length >= 2 && t.length <= 60 && /^[\p{L}][\p{L}\s'-]*$/u.test(t);
}

// ---------- e-mail (é o login: um por conta) ----------

export const EMAIL_MAXIMO = 254;

export function emailValido(v: string): boolean {
  const t = v.trim();
  return t.length <= EMAIL_MAXIMO && /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i.test(t);
}

/** Forma única do e-mail (para comparar e guardar): sem espaços, minúsculo */
export const normalizarEmail = (v: string) => v.trim().toLowerCase();

// ---------- senha ----------

export const SENHA_MINIMA = 8;
export const SENHA_MAXIMA = 128;

export interface RegraSenha {
  id: 'tamanho' | 'maiuscula' | 'minuscula' | 'numero' | 'simbolo' | 'pessoal';
  ok: boolean;
}

// Senhas que aparecem no topo de todo vazamento: recusadas mesmo cumprindo as regras
const SENHAS_COMUNS = ['12345678', '123456789', 'password', 'senha123', 'qwerty', 'abc12345', 'mintyo', 'treeyo', 'mudar123', '11111111', 'iloveyou'];

// Regras da senha.
export function regrasSenha(senha: string, pessoais: string[] = []): RegraSenha[] {
  const s = normalizar(senha);
  const partes = pessoais
    .flatMap((p) => normalizar(p.split('@')[0]).split(/[\s._-]+/))
    .filter((p) => p.length >= 3);
  const comum = SENHAS_COMUNS.some((c) => s.includes(c));
  return [
    { id: 'tamanho', ok: senha.length >= SENHA_MINIMA && senha.length <= SENHA_MAXIMA },
    { id: 'maiuscula', ok: /\p{Lu}/u.test(senha) },
    { id: 'minuscula', ok: /\p{Ll}/u.test(senha) },
    { id: 'numero', ok: /\d/.test(senha) },
    { id: 'simbolo', ok: /[^\p{L}\d\s]/u.test(senha) },
    { id: 'pessoal', ok: senha.length > 0 && !comum && !partes.some((p) => s.includes(p)) },
  ];
}

/** 0 (vazia) a 4 (forte) */
export function forcaSenha(senha: string, pessoais: string[] = []): 0 | 1 | 2 | 3 | 4 {
  if (!senha) return 0;
  const regras = regrasSenha(senha, pessoais);
  if (!regras.find((r) => r.id === 'pessoal')?.ok) return 1;
  const cumpridas = regras.filter((r) => r.ok).length; // até 6
  if (cumpridas === 6) return senha.length >= 12 ? 4 : 3;
  return cumpridas >= 4 ? 2 : 1;
}


// ---------- código de verificação ----------

export const TAMANHO_CODIGO = 6;

/** "ana.souza@gmail.com" -> "an•••••••@gmail.com" (mostrar sem expor tudo) */
export function esconderEmail(v: string): string {
  const [usuario, dominio] = normalizarEmail(v).split('@');
  if (!dominio) return v;
  return `${usuario.slice(0, 2)}${'•'.repeat(Math.max(usuario.length - 2, 3))}@${dominio}`;
}
