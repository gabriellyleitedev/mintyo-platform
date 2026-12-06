const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_EXTENSO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** "2026-12-05" -> "5 dez" */
export const dataCurta = (d: string) => `${Number(d.slice(8, 10))} ${MESES[Number(d.slice(5, 7)) - 1]}`;

/** "2026-12-05" -> "sex, 5 dez" */
export const dataComDia = (d: string) => `${DIAS[new Date(`${d}T00:00:00Z`).getUTCDay()]}, ${dataCurta(d)}`;

/** "2026-12-05" -> "dez" */
export const mesCurtoDeData = (d: string) => MESES[Number(d.slice(5, 7)) - 1];

/** "2026-10" -> "outubro" */
export const mesExtensoDe = (m: string) => MESES_EXTENSO[Number(m.slice(5, 7)) - 1];

/** "2026-03-06" -> "6 de março" */
export const dataPorExtenso = (d: string) => `${Number(d.slice(8, 10))} de ${MESES_EXTENSO[Number(d.slice(5, 7)) - 1]}`;
