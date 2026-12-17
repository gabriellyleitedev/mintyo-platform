import { describe, expect, it } from 'vitest';
import { pedidoDeOi, periodoDoDia, saudacaoFalada, tipoDeReencontro } from './reencontro';

const MIN = 60_000;
const hora = (h: number, m = 0) => new Date(2026, 11, 17, h, m).getTime();

describe('tipoDeReencontro', () => {
  it('sem conversa antes é a primeira', () => {
    expect(tipoDeReencontro(null, hora(21))).toBe('primeira');
  });

  it('logo depois de falar, só atende', () => {
    expect(tipoDeReencontro(hora(21) - 5 * MIN, hora(21))).toBe('agora');
    expect(tipoDeReencontro(hora(21) - 29 * MIN, hora(21))).toBe('agora');
  });

  it('mais tarde no mesmo dia, já é um "de novo"', () => {
    expect(tipoDeReencontro(hora(14), hora(18))).toBe('depois');
  });

  it('muitas horas depois, ou no dia seguinte, cumprimenta como a primeira vez', () => {
    expect(tipoDeReencontro(hora(8), hora(20))).toBe('primeira');
    expect(tipoDeReencontro(new Date(2026, 11, 16, 23, 50).getTime(), hora(0, 20))).toBe('primeira');
  });

  it('relógio mudado para trás não quebra', () => {
    expect(tipoDeReencontro(hora(22), hora(21))).toBe('primeira');
  });
});

describe('o que ela diz', () => {
  const sempreZero = () => 0;

  it('boa noite só na primeira vez do dia', () => {
    expect(saudacaoFalada('Gabi', 'primeira', 21, sempreZero)).toBe('Boa noite, Gabi! Como posso te ajudar?');
    expect(saudacaoFalada('Gabi', 'depois', 21, sempreZero)).toBe('Oi de novo, Gabi! Em que posso ajudar?');
    expect(saudacaoFalada('Gabi', 'agora', 21, sempreZero)).toBe('Pois não?');
  });

  it('sem nome, não deixa vírgula sobrando', () => {
    expect(saudacaoFalada('', 'primeira', 9, sempreZero)).toBe('Bom dia! Como posso te ajudar?');
    expect(saudacaoFalada('', 'depois', 9, sempreZero)).toBe('Oi de novo! Em que posso ajudar?');
  });

  it('cada hora com o seu cumprimento', () => {
    expect([2, 9, 15, 21].map(periodoDoDia)).toEqual(['Boa madrugada', 'Bom dia', 'Boa tarde', 'Boa noite']);
  });

  it('o pedido para a voz ao vivo muda com a situação', () => {
    expect(pedidoDeOi('Gabi', 'primeira', 21)).toContain('boa noite');
    expect(pedidoDeOi('Gabi', 'depois', 21)).toContain('Não diga bom dia');
    expect(pedidoDeOi('Gabi', 'agora', 21)).toContain('Não cumprimente de novo');
  });
});
