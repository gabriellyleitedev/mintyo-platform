const AGRADECIMENTO = /^(?:(?:muito|mto|brigad[oa]o?)\s+)?(?:obrigad[oa]|brigad[oa]|valeu)(?:\s+(?:mesmo|demais|viu|ai|ta|tudo))*$/;

const ENCERRA = [
  /\b(?:pode|vai|vou|quero|pra|para) (?:desligar|parar|encerrar|ir embora)\b/,
  /\bdesliga\b/,
  /\bencerra\b/,
  /\btchau\b/,
  /\bate (?:mais|logo|amanha|a proxima|depois)\b/,
  /\bnao quero mais (?:falar|conversar)\b/,
  /\b(?:chega|e so) (?:por hoje|isso)\b/,
  /\bpor hoje (?:e so|chega|esta bom|ta bom)\b/,
  /\bera so isso\b/,
  /\bso isso mesmo\b/,
];

const PERGUNTA = /\b(?:quanto|quantos|quanta|qual|quais|como|quando|onde|quem|me (?:diz|fala|mostra|conta)|mostra|calcula)\b/;

function limpar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Só encerra quando a fala é curta e é mesmo uma despedida, para "valeu, agora me diz o saldo" não desligar no meio do pedido */
export function ehDespedida(texto: string): boolean {
  const limpo = limpar(texto);
  if (!limpo) return false;
  const palavras = limpo.split(' ').length;
  if (palavras <= 4 && AGRADECIMENTO.test(limpo)) return true;
  if (palavras > 12 || PERGUNTA.test(limpo)) return false;
  return ENCERRA.some((regra) => regra.test(limpo));
}
