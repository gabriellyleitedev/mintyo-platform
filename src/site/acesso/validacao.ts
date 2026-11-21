// Regras de cadastro e login da Treeyo. Tudo aqui é conferido também no
// servidor quando ele existir: no navegador serve para avisar cedo, não para
// proteger (quem quiser burla o JavaScript).

const soDigitos = (v: string) => v.replace(/\D/g, '');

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

// ---------- CPF (identifica a pessoa: um CPF, uma conta) ----------

export function mascaraCpf(v: string): string {
  const d = soDigitos(v).slice(0, 11);
  if (d.length > 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  if (d.length > 6) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  if (d.length > 3) return `${d.slice(0, 3)}.${d.slice(3)}`;
  return d;
}

/** Confere os dois dígitos verificadores (e recusa 000.000.000-00 e afins) */
export function cpfValido(v: string): boolean {
  const d = soDigitos(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const digito = (ate: number) => {
    let soma = 0;
    for (let i = 0; i < ate; i++) soma += Number(d[i]) * (ate + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(9) === Number(d[9]) && digito(10) === Number(d[10]);
}

// ---------- celular (recuperar a conta e verificação em duas etapas) ----------

export function mascaraCelular(v: string): string {
  const d = soDigitos(v).slice(0, 11);
  if (d.length > 7) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length > 2) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length > 0) return `(${d}`;
  return d;
}

/** Celular brasileiro: DDD válido + 9 dígitos começando com 9 */
export function celularValido(v: string): boolean {
  const d = soDigitos(v);
  return d.length === 11 && /^[1-9][1-9]9\d{8}$/.test(d);
}

// ---------- senha ----------

export const SENHA_MINIMA = 8;
export const SENHA_MAXIMA = 128;

export interface RegraSenha {
  id: 'tamanho' | 'maiuscula' | 'minuscula' | 'numero' | 'simbolo' | 'pessoal';
  ok: boolean;
}

// Senhas que aparecem no topo de todo vazamento: recusadas mesmo cumprindo as regras
const SENHAS_COMUNS = ['12345678', '123456789', 'password', 'senha123', 'qwerty', 'abc12345', 'treeyo', 'mudar123', '11111111', 'iloveyou'];

/**
 * Regras da senha. "pessoal": não pode conter o nome, o sobrenome, a parte
 * do e-mail antes do @, nem ser uma senha muito comum.
 */
export function regrasSenha(senha: string, pessoais: string[] = []): RegraSenha[] {
  const s = normalizar(senha);
  const partes = pessoais
    .flatMap((p) => normalizar(p).split(/[\s@._-]+/))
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

export const senhaAceita = (senha: string, pessoais: string[] = []) =>
  regrasSenha(senha, pessoais).every((r) => r.ok);

// ---------- código de verificação ----------

export const TAMANHO_CODIGO = 6;
export const codigoValido = (v: string) => new RegExp(`^\\d{${TAMANHO_CODIGO}}$`).test(v);

/** "ana.souza@gmail.com" -> "an•••••••@gmail.com" (mostrar sem expor tudo) */
export function esconderEmail(v: string): string {
  const [usuario, dominio] = normalizarEmail(v).split('@');
  if (!dominio) return v;
  return `${usuario.slice(0, 2)}${'•'.repeat(Math.max(usuario.length - 2, 3))}@${dominio}`;
}
