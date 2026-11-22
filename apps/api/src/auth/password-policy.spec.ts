import { describe, expect, it } from 'vitest';
import { passwordProblem } from './password-policy.js';

const ANA = ['Ana', 'Souza', 'ana.souza@gmail.com'];

describe('passwordProblem', () => {
  it('aceita uma senha que cumpre todas as regras', () => {
    expect(passwordProblem('Pé-de-Feijão 42', ANA)).toBeNull();
  });

  it.each([
    ['curta', 'Ab1!xyz', 'Use 8 caracteres ou mais'],
    ['sem maiúscula', 'abcdef1!', 'Falta uma letra maiúscula'],
    ['sem minúscula', 'ABCDEF1!', 'Falta uma letra minúscula'],
    ['sem número', 'Abcdefg!', 'Falta um número'],
    ['sem símbolo', 'Abcdefg1', 'Falta um símbolo (! @ # …)'],
    ['com o nome', 'Souza#2026', 'Evite seu nome, e-mail ou senhas comuns'],
    ['com o nome sem acento', 'Ána!Bolo9', 'Evite seu nome, e-mail ou senhas comuns'],
    ['comum', 'Senha123!', 'Evite seu nome, e-mail ou senhas comuns'],
  ])('recusa senha %s', (_caso, senha, mensagem) => {
    expect(passwordProblem(senha, ANA)).toBe(mensagem);
  });

  it('do e-mail só considera o que vem antes do @', () => {
    expect(passwordProblem('Comida#Gmail9', ANA)).toBeNull();
    expect(passwordProblem('Souza.Mais#9', ANA)).toBe('Evite seu nome, e-mail ou senhas comuns');
  });
});
