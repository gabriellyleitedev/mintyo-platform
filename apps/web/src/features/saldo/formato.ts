import { formatarCentavos, type Centavos } from '@/domain/dinheiro';
type MesISO = string;

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_EXTENSO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const partes = (mes: MesISO) => mes.split('-').map(Number) as [number, number];

export const mesCurto = (mes: MesISO) => MESES[partes(mes)[1] - 1];

export const mesAno = (mes: MesISO) => `${mesCurto(mes)}/${String(partes(mes)[0]).slice(2)}`;

export const mesExtenso = (mes: MesISO) => `${MESES_EXTENSO[partes(mes)[1] - 1]} de ${partes(mes)[0]}`;

export const dataExtensa = (data: string) => {
  const [ano, mes, dia] = data.split('-').map(Number);
  return `${dia} ${MESES[mes - 1]} ${ano}`;
};

export const comSinal = (c: Centavos) => `${c >= 0 ? '+' : '−'}${formatarCentavos(Math.abs(c))}`;

const compacto = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 });
export const moedaCompacta = (c: Centavos) => compacto.format(c / 100);

export const plural = (n: number, singular: string, varios: string) => `${n} ${n === 1 ? singular : varios}`;

export function partesDoValor(centavos: Centavos): [string, string] {
  const texto = formatarCentavos(centavos);
  const virgula = texto.lastIndexOf(',');
  return virgula < 0 ? [texto, ''] : [texto.slice(0, virgula), texto.slice(virgula)];
}
