const POR_VISITANTE = 30;

/** Contagem em memória: zera quando o dia vira ou o servidor reinicia */
export class LimiteDiario {
  private dia = '';
  private total = 0;
  private readonly porVisitante = new Map<string, number>();

  constructor(private readonly teto: number) {}

  consumir(visitante: string, hoje: string): boolean {
    if (hoje !== this.dia) {
      this.dia = hoje;
      this.total = 0;
      this.porVisitante.clear();
    }
    const usados = this.porVisitante.get(visitante) ?? 0;
    if (this.total >= this.teto || usados >= POR_VISITANTE) return false;
    this.total += 1;
    this.porVisitante.set(visitante, usados + 1);
    return true;
  }
}
