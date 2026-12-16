import { describe, expect, it } from 'vitest';
import { decodeOfx, OFX_MAX_MOVEMENTS, OfxError, parseOfx } from './ofx.js';

const movimento = (campos: Record<string, string>) =>
  `<STMTTRN>\n${Object.entries(campos).map(([tag, valor]) => `<${tag}>${valor}`).join('\n')}\n</STMTTRN>`;
const arquivo = (...movimentos: string[]) =>
  `OFXHEADER:100\nCHARSET:1252\n\n<OFX>\n<BANKACCTFROM>\n<BANKID>0341\n<ACCTID>12345-6\n</BANKACCTFROM>\n<BANKTRANLIST>\n${movimentos.join('\n')}\n</BANKTRANLIST>\n</OFX>`;
const valido = { DTPOSTED: '20261203', TRNAMT: '-10.00', FITID: '1', MEMO: 'Tarifa' };

describe('parseOfx', () => {
  it('1. lê o OFX antigo (SGML), com o banco e a conta', () => {
    expect(parseOfx(arquivo(movimento(valido)))).toEqual({
      bankId: '0341',
      accountId: '12345-6',
      movements: [{ fitId: '1', date: '2026-12-03', amountCents: -1000, description: 'Tarifa' }],
      ignored: 0,
    });
  });

  it('1. lê o OFX em XML, com NAME no lugar de MEMO e texto escapado', () => {
    const xml = '<?xml version="1.0"?><OFX><STMTTRN><DTPOSTED>20261101</DTPOSTED><TRNAMT>5</TRNAMT><NAME>Silva &amp; Filhos</NAME></STMTTRN></OFX>';
    expect(parseOfx(xml).movements).toEqual([{ fitId: null, date: '2026-11-01', amountCents: 500, description: 'Silva & Filhos' }]);
  });

  it('2. acentos em Windows-1252 e em UTF-8', () => {
    const texto = arquivo(movimento({ ...valido, MEMO: 'Clínica São João' }));
    expect(parseOfx(decodeOfx(Buffer.from(texto, 'latin1'))).movements[0].description).toBe('Clínica São João');
    const utf8 = texto.replace('CHARSET:1252', 'CHARSET:NONE');
    expect(parseOfx(decodeOfx(Buffer.from(utf8, 'utf8'))).movements[0].description).toBe('Clínica São João');
  });

  it.each([
    ['1240,50', 124_050],
    ['-1240.50', -124_050],
    ['+0.29', 29],
    ['-1.15', -115],
    ['7', 700],
    ['-10.5000', -1050],
  ])('3. valor %s vira %i centavos, sem erro de arredondamento', (valor, centavos) => {
    expect(parseOfx(arquivo(movimento({ ...valido, TRNAMT: valor }))).movements[0].amountCents).toBe(centavos);
  });

  it('4. data com fuso continua no mesmo dia', () => {
    expect(parseOfx(arquivo(movimento({ ...valido, DTPOSTED: '20261231235959[-3:BRT]' }))).movements[0].date).toBe('2026-12-31');
  });

  it.each([
    ['valor zero', { TRNAMT: '0.00' }],
    ['valor com separador de milhar', { TRNAMT: '1,234.56' }],
    ['valor com fração de centavo', { TRNAMT: '1.239' }],
    ['valor alto demais', { TRNAMT: '99999999999.00' }],
    ['valor que não é número', { TRNAMT: 'abc' }],
    ['data impossível', { DTPOSTED: '20260230' }],
    ['sem data', { DTPOSTED: '' }],
  ])('5. %s: a linha fica de fora e é contada', (_, troca) => {
    const lido = parseOfx(arquivo(movimento({ ...valido, ...troca }), movimento(valido)));
    expect(lido.movements).toHaveLength(1);
    expect(lido.ignored).toBe(1);
  });

  it('5. movimento sem fechamento fica de fora', () => {
    const lido = parseOfx(arquivo('<STMTTRN>\n<DTPOSTED>20261203\n<TRNAMT>-12', movimento(valido)));
    expect(lido.movements).toHaveLength(1);
    expect(lido.ignored).toBe(1);
  });

  it.each(['', 'data;valor\n01/12;10', '<html></html>'])('6. recusa o que não é OFX: %j', (texto) => {
    expect(() => parseOfx(texto)).toThrow('não é um extrato OFX');
  });

  it('6. arquivo cortado no meio é recusado, sem importar valor pela metade', () => {
    const inteiro = arquivo(movimento({ ...valido, TRNAMT: '-1250.00' }));
    expect(() => parseOfx(inteiro.slice(0, inteiro.indexOf('1250') + 2))).toThrow('incompleto');
  });

  it('7. arquivo grande e malformado responde rápido', () => {
    const lixo = `<OFX>${'<MEMO>'.repeat(200_000)}${'x'.repeat(800_000)}<STMTTRN><TRNAMT>${'9'.repeat(100_000)}</OFX>`;
    const inicio = performance.now();
    expect(parseOfx(lixo).movements).toEqual([]);
    expect(performance.now() - inicio).toBeLessThan(1000);
  });

  it(`21. mais de ${OFX_MAX_MOVEMENTS} movimentos é recusado`, () => {
    const muitos = Array.from({ length: OFX_MAX_MOVEMENTS + 1 }, () => movimento(valido));
    expect(() => parseOfx(arquivo(...muitos))).toThrow(OfxError);
  });

  it('22. arquivo com duas contas é recusado', () => {
    const duas = arquivo(movimento(valido)).replace('</OFX>', '<CCACCTFROM>\n<ACCTID>999\n</CCACCTFROM>\n</OFX>');
    expect(() => parseOfx(duas)).toThrow('mais de uma conta');
  });

  it('11 e 12. não junta linhas: iguais ou com o mesmo FITID continuam duas', () => {
    expect(parseOfx(arquivo(movimento(valido), movimento(valido))).movements).toHaveLength(2);
  });
});
