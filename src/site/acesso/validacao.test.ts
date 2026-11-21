import { describe, expect, it } from 'vitest';
import {
  celularValido, codigoValido, cpfValido, emailValido, esconderEmail, forcaSenha,
  mascaraCelular, mascaraCpf, nomeValido, regrasSenha, senhaAceita,
} from './validacao';

describe('nomeValido', () => {
  it.each(['Ana', 'José', "D'Ávila", 'Maria Clara', 'Silva-Souza'])('aceita "%s"', (n) => expect(nomeValido(n)).toBe(true));
  it.each(['', 'A', '  ', 'Ana1', '@na', '-Ana'])('recusa "%s"', (n) => expect(nomeValido(n)).toBe(false));
});

describe('emailValido', () => {
  it.each(['ana@gmail.com', ' ana.souza@empresa.com.br ', 'a+b@x.io'])('aceita "%s"', (e) => expect(emailValido(e)).toBe(true));
  it.each(['ana', 'ana@', 'ana@gmail', 'ana @gmail.com', 'ana@gmail.c', '@gmail.com'])('recusa "%s"', (e) => expect(emailValido(e)).toBe(false));
});

describe('CPF', () => {
  it('formata enquanto digita', () => {
    expect(mascaraCpf('529')).toBe('529');
    expect(mascaraCpf('5299')).toBe('529.9');
    expect(mascaraCpf('5299822')).toBe('529.982.2');
    expect(mascaraCpf('52998224725999')).toBe('529.982.247-25');
  });
  it.each(['529.982.247-25', '52998224725', '111.444.777-35'])('aceita %s', (c) => expect(cpfValido(c)).toBe(true));
  it.each(['529.982.247-24', '111.111.111-11', '000.000.000-00', '123', ''])('recusa %s', (c) => expect(cpfValido(c)).toBe(false));
});

describe('celular', () => {
  it('formata enquanto digita', () => {
    expect(mascaraCelular('11')).toBe('(11');
    expect(mascaraCelular('119')).toBe('(11) 9');
    expect(mascaraCelular('11987654321')).toBe('(11) 98765-4321');
  });
  it.each(['(11) 98765-4321', '21912345678'])('aceita %s', (c) => expect(celularValido(c)).toBe(true));
  it.each(['(11) 8765-4321', '(01) 98765-4321', '1198765432', ''])('recusa %s', (c) => expect(celularValido(c)).toBe(false));
});

describe('senha', () => {
  const ok = (senha: string, pessoais: string[] = []) =>
    Object.fromEntries(regrasSenha(senha, pessoais).map((r) => [r.id, r.ok]));

  it('confere cada regra', () => {
    expect(ok('abc')).toEqual({ tamanho: false, maiuscula: false, minuscula: true, numero: false, simbolo: false, pessoal: true });
    expect(ok('Cafe#Verde42')).toEqual({ tamanho: true, maiuscula: true, minuscula: true, numero: true, simbolo: true, pessoal: true });
  });

  it('recusa nome, sobrenome e e-mail dentro da senha (sem ligar para acento)', () => {
    const pessoais = ['Gabrielly', 'Leite', 'gabi.leite@gmail.com'];
    expect(senhaAceita('Gabrielly#2026', pessoais)).toBe(false);
    expect(senhaAceita('LEITE#forte9', pessoais)).toBe(false);
    expect(senhaAceita('Gabi#Forte99x', pessoais)).toBe(false);
    expect(senhaAceita('Cafe#Verde42', pessoais)).toBe(true);
  });

  it('recusa senhas comuns', () => {
    expect(senhaAceita('Senha123!')).toBe(false);
    expect(senhaAceita('A!12345678')).toBe(false);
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
  it('código tem 6 dígitos', () => {
    expect(codigoValido('123456')).toBe(true);
    expect(codigoValido('12345')).toBe(false);
    expect(codigoValido('12a456')).toBe(false);
  });
  it('esconde o e-mail', () => {
    expect(esconderEmail('Ana.Souza@Gmail.com')).toBe('an•••••••@gmail.com');
    expect(esconderEmail('ab@x.io')).toBe('ab•••@x.io');
  });
});
