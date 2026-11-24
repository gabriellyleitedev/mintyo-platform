import { PLANOS } from '@/site/textos';
import { ROTAS_SITE } from '@/site/rotas';

export type Plano = (typeof PLANOS.itens)[number];

/** Link do criar conta com o plano já escolhido */
export const linkDoPlano = (plano: Plano) => `${ROTAS_SITE.criarConta}?plano=${plano.slug}`;

/** Plano que veio no link (?plano=broto); null se não veio ou não existe */
export const planoDoLink = (busca: string): Plano | null => {
  const slug = new URLSearchParams(busca).get('plano');
  return PLANOS.itens.find((p) => p.slug === slug) ?? null;
};
