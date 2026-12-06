
export type Centavos = number;

export const VALOR_MAXIMO_CENTAVOS: Centavos = 99_999_999_999;

const moedaBRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatarCentavos(centavos: Centavos): string {
  return moedaBRL.format(centavos / 100);
}

export function reaisParaCentavos(reais: number): Centavos {
  return Math.round(reais * 100);
}

export function textoParaCentavos(texto: string): Centavos | null {
  const limpo = texto.replace(/R\$/gi, '').replace(/\s/g, '');
  if (limpo === '') return null;

  let inteiro: string;
  let decimal = '';

  if (limpo.includes(',')) {
    const partes = limpo.split(',');
    if (partes.length !== 2) return null;
    [inteiro, decimal] = partes;
    if (!/^\d{1,3}(\.\d{3})*$|^\d+$/.test(inteiro)) return null;
    inteiro = inteiro.replace(/\./g, '');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) {
    inteiro = limpo.replace(/\./g, '');
  } else {
    const partes = limpo.split('.');
    if (partes.length > 2) return null;
    [inteiro, decimal = ''] = partes;
  }

  if (!/^\d+$/.test(inteiro) || !/^\d{0,2}$/.test(decimal)) return null;

  return Number(inteiro) * 100 + Number(decimal.padEnd(2, '0'));
}

export type ErroValor = 'obrigatorio' | 'invalido' | 'zero' | 'acima_do_limite';

export function validarValor(texto: string): { ok: true; centavos: Centavos } | { ok: false; erro: ErroValor } {
  if (texto.trim() === '') return { ok: false, erro: 'obrigatorio' };
  const centavos = textoParaCentavos(texto);
  if (centavos === null) return { ok: false, erro: 'invalido' };
  if (centavos === 0) return { ok: false, erro: 'zero' };
  if (centavos > VALOR_MAXIMO_CENTAVOS) return { ok: false, erro: 'acima_do_limite' };
  return { ok: true, centavos };
}

export const MENSAGENS_ERRO_VALOR: Record<ErroValor, string> = {
  obrigatorio: 'Diga quanto foi',
  invalido: 'Valor estranho. Escreva assim: 1.500,00',
  zero: 'O valor precisa ser maior que zero',
  acima_do_limite: 'Esse valor é alto demais',
};

export function centavosParaTexto(centavos: Centavos): string {
  return (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
