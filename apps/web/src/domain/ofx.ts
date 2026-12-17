export interface MovimentoOfx {
  data: string;
  valorCentavos: number;
  descricao: string;
}

export function decodificarOfx(bytes: ArrayBuffer): string {
  const cabecalho = new TextDecoder('latin1').decode(bytes.slice(0, 400));
  const latino = /CHARSET:\s*1252|ENCODING:\s*(?:USASCII|LATIN)/i.test(cabecalho);
  try {
    return new TextDecoder(latino ? 'windows-1252' : 'utf-8', { fatal: !latino }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

const campo = (bloco: string, tag: string) => new RegExp(`<${tag}>[ \t]*([^<\r\n]*)`, 'i').exec(bloco)?.[1].trim() ?? '';

function emCentavos(texto: string): number | null {
  const limpo = texto.replace(/\s/g, '');
  const normal = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo;
  const n = Number(normal);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

export function lerOfx(texto: string): MovimentoOfx[] {
  const blocos = texto.match(/<STMTTRN>[\s\S]*?(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>|$)/gi) ?? [];
  const movimentos: MovimentoOfx[] = [];
  for (const bloco of blocos) {
    const dia = /^(\d{4})(\d{2})(\d{2})/.exec(campo(bloco, 'DTPOSTED'));
    const valorCentavos = emCentavos(campo(bloco, 'TRNAMT'));
    if (!dia || valorCentavos === null || valorCentavos === 0) continue;
    const descricao = (campo(bloco, 'MEMO') || campo(bloco, 'NAME')).replace(/\s+/g, ' ').slice(0, 200);
    movimentos.push({ data: `${dia[1]}-${dia[2]}-${dia[3]}`, valorCentavos, descricao });
  }
  return movimentos;
}
