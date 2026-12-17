import { describe, expect, it } from 'vitest';
import { joinWithPauses, silence, splitForSpeech } from './speech-pauses.js';

describe('splitForSpeech', () => {
  it('uma frase por trecho, com pausa maior na pergunta e nenhuma no final', () => {
    expect(splitForSpeech('Olhei as suas contas hoje. O saldo está tranquilo até sexta. Quer que eu te lembre?')).toEqual([
      { text: 'Olhei as suas contas hoje.', pauseAfterMs: 340 },
      { text: 'O saldo está tranquilo até sexta.', pauseAfterMs: 340 },
      { text: 'Quer que eu te lembre?', pauseAfterMs: 0 },
    ]);
  });

  it('pausa maior entre parágrafos', () => {
    const parts = splitForSpeech('Primeiro parágrafo aqui.\n\nSegundo parágrafo aqui.');
    expect(parts.map((p) => p.pauseAfterMs)).toEqual([640, 0]);
  });

  it('junta frase muito curta com a seguinte e não corta decimais', () => {
    expect(splitForSpeech('Oi! Sobrou 3.5 mil no mês, bem tranquilo.')).toEqual([{ text: 'Oi! Sobrou 3.5 mil no mês, bem tranquilo.', pauseAfterMs: 0 }]);
  });

  it('limita o número de trechos para não abrir conexões demais', () => {
    const texto = Array.from({ length: 20 }, (_, i) => `Esta é a frase número ${i + 1} do texto.`).join(' ');
    expect(splitForSpeech(texto).length).toBeLessThanOrEqual(8);
  });

  it('texto vazio não gera trechos', () => {
    expect(splitForSpeech('  \n ')).toEqual([]);
  });
});

describe('silêncio', () => {
  it('tem o tamanho de quadros inteiros de MP3 e cada um começa com o cabeçalho', () => {
    const s = silence(240);
    expect(s.length).toBe(10 * 288);
    expect(s.subarray(0, 4).toString('hex')).toBe('fff3a4c4');
    expect(s.subarray(288, 292).toString('hex')).toBe('fff3a4c4');
  });

  it('une os áudios com a respiração do começo e a pausa de cada trecho', () => {
    const a = Buffer.from('AAAA');
    const b = Buffer.from('BB');
    const joined = joinWithPauses([a, b], [{ text: 'a', pauseAfterMs: 240 }, { text: 'b', pauseAfterMs: 0 }]);
    expect(joined.length).toBe(5 * 288 + 4 + 10 * 288 + 2);
  });
});
