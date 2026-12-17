import { describe, expect, it } from 'vitest';
import { lerOfx } from './ofx';

const SGML = `OFXHEADER:100
DATA:OFXSGML
CHARSET:1252

<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261203120000[-3:BRT]
<TRNAMT>-1240.50
<FITID>1
<MEMO>Pix enviado Fornecedor Alfa
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20261204
<TRNAMT>7200,00
<FITID>2
<NAME>Clínica Sorriso
</STMTTRN>
<STMTTRN>
<DTPOSTED>20261205
<TRNAMT>0.00
<MEMO>Zerado
</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;

describe('lerOfx', () => {
  it('lê o OFX antigo (sem tags de fechamento), com vírgula ou ponto, e ignora o que não tem valor', () => {
    expect(lerOfx(SGML)).toEqual([
      { data: '2026-12-03', valorCentavos: -124_050, descricao: 'Pix enviado Fornecedor Alfa' },
      { data: '2026-12-04', valorCentavos: 720_000, descricao: 'Clínica Sorriso' },
    ]);
  });

  it('lê o OFX em XML', () => {
    const xml = '<OFX><STMTTRN><DTPOSTED>20261101</DTPOSTED><TRNAMT>-10.00</TRNAMT><MEMO>Tarifa</MEMO></STMTTRN></OFX>';
    expect(lerOfx(xml)).toEqual([{ data: '2026-11-01', valorCentavos: -1000, descricao: 'Tarifa' }]);
  });

  it('arquivo que não é OFX não traz nada', () => {
    expect(lerOfx('qualquer coisa')).toEqual([]);
  });
});
