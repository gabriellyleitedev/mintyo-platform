
import type { StatusLancamento, TipoLancamento } from "@/types/lancamento";

export const TITULO_NOVO: Record<TipoLancamento, string> = {
    Entrada: "Dinheiro que entrou",
    Saída: "Dinheiro que saiu",
    Investimento: "Dinheiro investido",
};

export const ABA_TIPO: Record<TipoLancamento, string> = {
    Entrada: "Recebi",
    Saída: "Gastei",
    Investimento: "Investi",
};

export const PERGUNTA_CATEGORIA: Record<TipoLancamento, string> = {
    Entrada: "De onde veio o dinheiro?",
    Saída: "Com o que você gastou?",
    Investimento: "Onde você investiu?",
};

export const PERGUNTA_CATEGORIA_CURTA: Record<TipoLancamento, string> = {
    Entrada: "De onde veio?",
    Saída: "Com o quê?",
    Investimento: "Onde investiu?",
};

export const EXEMPLO_CATEGORIA: Record<TipoLancamento, string> = {
    Entrada: "Ex.: cliente, venda",
    Saída: "Ex.: aluguel, luz",
    Investimento: "Ex.: poupança, CDB",
};

export const FALTA_CATEGORIA: Record<TipoLancamento, string> = {
    Entrada: "Diga de onde veio o dinheiro",
    Saída: "Diga com o que você gastou",
    Investimento: "Diga onde você investiu",
};

export function statusLeigo(tipo: TipoLancamento, status: StatusLancamento): string {
    const ja = status === "Pago" || status === "Executado";
    if (tipo === "Entrada") return ja ? "Já recebi" : "Ainda vou receber";
    if (tipo === "Saída") return ja ? "Já paguei" : "Ainda vou pagar";
    return ja ? "Já investi" : "Vou investir";
}

export const PERGUNTA_METODO: Record<TipoLancamento, string> = {
    Entrada: "Como você recebeu?",
    Saída: "Como você pagou?",
    Investimento: "Como você transferiu?",
};
