// Senhas que aparecem no topo de todo vazamento: recusadas mesmo cumprindo as outras regras.
const COMMON = ['12345678', '123456789', 'password', 'senha123', 'qwerty', 'abc12345', 'mintyo', 'treeyo', 'mudar123', '11111111', 'iloveyou'];

const plain = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const RULES: { message: string; ok: (password: string, personal: string[]) => boolean }[] = [
  { message: 'Use 8 caracteres ou mais', ok: (p) => p.length >= 8 },
  { message: 'Falta uma letra maiúscula', ok: (p) => /\p{Lu}/u.test(p) },
  { message: 'Falta uma letra minúscula', ok: (p) => /\p{Ll}/u.test(p) },
  { message: 'Falta um número', ok: (p) => /\d/.test(p) },
  { message: 'Falta um símbolo (! @ # …)', ok: (p) => /[^\p{L}\d\s]/u.test(p) },
  {
    message: 'Evite seu nome, e-mail ou senhas comuns',
    ok: (p, personal) => {
      const password = plain(p);
      // Do e-mail só vale o que vem antes do @: "gmail" e "com" não são dado pessoal
      const parts = personal.flatMap((value) => plain(value.split('@')[0]).split(/[\s._-]+/)).filter((part) => part.length >= 3);
      return !COMMON.some((common) => password.includes(common)) && !parts.some((part) => password.includes(part));
    },
  },
];

/** Primeira regra que a senha não cumpre, ou null se estiver boa. */
export function passwordProblem(password: string, personal: string[]): string | null {
  return RULES.find((rule) => !rule.ok(password, personal))?.message ?? null;
}
