
export type DataISO = string;

const doisDigitos = (n: number) => String(n).padStart(2, '0');

export function dataLocalISO(data: Date = new Date()): DataISO {
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}

/** Ano mínimo/máximo aceitos — evita "01/01/0026" digitado por engano. */
const ANO_MINIMO = 1900;
const ANO_MAXIMO = 2100;

export function isDataValida(ano: number, mes: number, dia: number): boolean {
  if (!Number.isInteger(ano) || !Number.isInteger(mes) || !Number.isInteger(dia)) return false;
  if (ano < ANO_MINIMO || ano > ANO_MAXIMO || mes < 1 || mes > 12 || dia < 1) return false;
  const ultimoDia = new Date(ano, mes, 0).getDate();
  return dia <= ultimoDia;
}

export function brParaDataISO(br: string): DataISO | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(br.trim());
  if (!match) return null;
  const [, dia, mes, ano] = match.map(Number);
  if (!isDataValida(ano, mes, dia)) return null;
  return `${ano}-${doisDigitos(mes)}-${doisDigitos(dia)}`;
}

export function dataISOParaBR(iso: DataISO): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return '';
  const [, ano, mes, dia] = match;
  return `${dia}/${mes}/${ano}`;
}

export function isDataISO(valor: string): valor is DataISO {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!match) return false;
  const [, ano, mes, dia] = match.map(Number);
  return isDataValida(ano, mes, dia);
}

export function diferencaEmDias(a: DataISO, b: DataISO): number {
  const utc = (iso: DataISO) => {
    const [ano, mes, dia] = iso.split('-').map(Number);
    return Date.UTC(ano, mes - 1, dia);
  };
  return Math.round((utc(b) - utc(a)) / 86_400_000);
}
