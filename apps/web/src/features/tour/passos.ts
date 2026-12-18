import { ROUTES } from '@/constants/navigation';

export interface Passo { alvo: string; titulo: string; texto: string }

export const PASSOS_POR_ROTA: Partial<Record<string, readonly Passo[]>> = {
  [ROUTES.visaoGeral]: [
    { alvo: '[data-assistente="overview.queue"]', titulo: 'Seu dia', texto: 'Oi, eu sou a Mint. Já separei o que precisa da sua atenção hoje.' },
    { alvo: 'section[aria-label^="Saldo: últimos"]', titulo: 'Saldo', texto: 'Este é o seu saldo. E eu já calculo como ele fica nos próximos dias.' },
    { alvo: '[data-tour="falar"]', titulo: 'Assistente Mint', texto: 'Quer saber alguma coisa? Fala comigo ou escreve. Eu respondo com os seus números.' },
  ],
  [ROUTES.evolucaoSaldo]: [
    { alvo: '[data-tour="evolucao"]', titulo: 'Evolução', texto: 'Aqui eu mostro como o seu dinheiro andou mês a mês, e para onde ele está indo.' },
  ],
  [ROUTES.lancamento]: [
    { alvo: '[data-tour="lancar"]', titulo: 'Extrato', texto: 'Me conta o que entrou ou saiu, do seu jeito. Eu organizo para você.' },
  ],
  [ROUTES.fluxoProjetado]: [
    { alvo: '[data-assistente="forecast.chart"]', titulo: 'Próximos meses', texto: 'Eu olho para a frente, para o aperto no caixa não te pegar de surpresa.' },
  ],
  [ROUTES.contas]: [
    { alvo: '[data-tour="contas"] > :last-child', titulo: 'Contas', texto: 'Junto tudo o que você tem a receber e a pagar, e já mostro o que sobra.' },
  ],
  [ROUTES.resultado]: [
    { alvo: '[data-tour="resultado"] > * > :first-child', titulo: 'Resultado', texto: 'E aqui está a verdade do mês: quanto realmente sobrou.' },
  ],
};

export const EVENTO_TOUR = 'mintyo:tour';

const prefixo = (usuarioId: string) => `@mintyo:tour:${usuarioId}:`;

export const tourVisto = (usuarioId: string, rota: string) => {
  try { return localStorage.getItem(prefixo(usuarioId) + rota) === '1'; } catch { return true; }
};

export const marcarTourVisto = (usuarioId: string, rota: string) => {
  try { localStorage.setItem(prefixo(usuarioId) + rota, '1'); } catch { /* sem armazenamento o tour só se repete */ }
};

export const esquecerTour = (usuarioId: string) => {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(prefixo(usuarioId))).forEach((k) => localStorage.removeItem(k));
  } catch { /* nada guardado, nada a apagar */ }
};
