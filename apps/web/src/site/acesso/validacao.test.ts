import { describe, expect, it } from 'vitest';
import {
  emailValido, esconderEmail, forcaSenha, nomeValido, regrasSenha,
} from './validacao';

describe('nomeValido', () => {
  it.each(['Ana', 'José', "D'Ávila", 'Maria Clara', 'Silva-Souza'])('aceita "%s"', (n) => expect(nomeValido(n)).toBe(true));
  it.each(['', 'A', '  ', 'Ana1', '@na', '-Ana'])('recusa "%s"', (n) => expect(nomeValido(n)).toBe(false));
});

describe('emailValido', () => {
  it.each(['ana@gmail.com', ' ana.souza@empresa.com.br ', 'a+b@x.io'])('aceita "%s"', (e) => expect(emailValido(e)).toBe(true));
  it.each(['ana', 'ana@', 'ana@gmail', 'ana @gmail.com', 'ana@gmail.c', '@gmail.com'])('recusa "%s"', (e) => expect(emailValido(e)).toBe(false));
});

describe('senha', () => {
  const ok = (senha: string, pessoais: string[] = []) =>
    Object.fromEntries(regrasSenha(senha, pessoais).map((r) => [r.id, r.ok]));

  it('confere cada regra', () => {
    expect(ok('abc')).toEqual({ tamanho: false, maiuscula: false, minuscula: true, numero: false, simbolo: false, pessoal: true });
    expect(ok('Cafe#Verde42')).toEqual({ tamanho: true, maiuscula: true, minuscula: true, numero: true, simbolo: true, pessoal: true });
  });

  it('aponta nome, sobrenome, e-mail e senhas comuns (sem ligar para acento)', () => {
    const pessoais = ['Ana', 'Souza', 'aninha.souza@gmail.com'];
    expect(ok('Ána#Forte2026', pessoais).pessoal).toBe(false);
    expect(ok('SOUZA#forte9', pessoais).pessoal).toBe(false);
    expect(ok('Aninha#Forte99x', pessoais).pessoal).toBe(false);
    expect(ok('Senha123!').pessoal).toBe(false);
    expect(ok('Cafe#Verde42', pessoais).pessoal).toBe(true);
    expect(ok('Comida#Gmail9', pessoais).pessoal).toBe(true);
  });

  it('força de 0 a 4', () => {
    expect(forcaSenha('')).toBe(0);
    expect(forcaSenha('abc')).toBe(1);
    expect(forcaSenha('Cafeverde42')).toBe(2);
    expect(forcaSenha('Cafe#Verde4')).toBe(3);
    expect(forcaSenha('Cafe#Verde42!x')).toBe(4);
  });
});

describe('outros', () => {
  it('esconde o e-mail', () => {
    expect(esconderEmail('Ana.Souza@Gmail.com')).toBe('an•••••••@gmail.com');
    expect(esconderEmail('ab@x.io')).toBe('ab•••@x.io');
  });
});
