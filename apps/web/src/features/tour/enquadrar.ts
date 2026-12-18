export interface Caixa { left: number; top: number; width: number; height: number }

const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function enquadrar(alvo: Caixa, tela: { width: number; height: number }) {
  const maximo = tela.width < 768 ? 1.18 : 1.9;
  const escala = limitar(Math.min((tela.width * 0.92) / alvo.width, (tela.height * 0.62) / alvo.height), 1, maximo);
  const x = limitar(tela.width / 2 - (alvo.left + alvo.width / 2) * escala, tela.width * (1 - escala), 0);
  const y = limitar(tela.height * 0.4 - (alvo.top + alvo.height / 2) * escala, tela.height * (1 - escala), 0);
  const foco = { left: alvo.left * escala + x, top: alvo.top * escala + y, width: alvo.width * escala, height: alvo.height * escala };
  return { escala, x, y, foco };
}
