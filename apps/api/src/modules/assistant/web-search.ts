export interface WebHit {
  title: string;
  url: string;
  snippet: string;
}

export interface WebResult {
  answer: string;
  hits: WebHit[];
}

export class WebSearchUnavailableError extends Error {}

export abstract class WebSearch {
  abstract readonly enabled: boolean;
  abstract search(query: string, opts?: { recent?: boolean }): Promise<WebResult>;
}

export class DisabledWebSearch extends WebSearch {
  readonly enabled = false;

  search(): Promise<WebResult> {
    return Promise.reject(new WebSearchUnavailableError('Pesquisa desligada'));
  }
}

interface TavilyResponse {
  answer?: string;
  results?: { title?: string; url?: string; content?: string }[];
}

const MAX_HITS = 5;

export const TRUSTED_DOMAINS = [
  'mercadolivre.com.br', 'amazon.com.br', 'magazineluiza.com.br', 'americanas.com.br', 'casasbahia.com.br', 'pontofrio.com.br', 'extra.com.br', 'submarino.com.br',
  'kabum.com.br', 'shopee.com.br', 'aliexpress.com', 'fastshop.com.br', 'carrefour.com.br', 'leroymerlin.com.br', 'netshoes.com.br', 'centauro.com.br', 'dafiti.com.br',
  'zattini.com.br', 'havan.com.br', 'ponto.com.br', 'terabyteshop.com.br', 'pichau.com.br', 'mercadopago.com.br',
  'apple.com', 'samsung.com', 'xiaomi.com', 'motorola.com.br', 'lg.com', 'sony.com.br', 'jbl.com.br', 'dell.com', 'lenovo.com', 'hp.com', 'logitech.com', 'philips.com.br',
  'soundcore.com', 'anker.com', 'adidas.com.br', 'nike.com.br', 'puma.com', 'newbalance.com.br', 'asics.com.br', 'oakley.com',
  'buscape.com.br', 'zoom.com.br', 'jacotei.com.br', 'promobit.com.br', 'pelando.com.br', 'reclameaqui.com.br', 'procon.sp.gov.br',
  'tecmundo.com.br', 'canaltech.com.br', 'tudocelular.com', 'techtudo.com.br', 'olhardigital.com.br', 'tecnoblog.net', 'adrenaline.com.br', 'hardware.com.br',
  'g1.globo.com', 'globo.com', 'uol.com.br', 'folha.uol.com.br', 'estadao.com.br', 'valor.globo.com', 'infomoney.com.br', 'exame.com', 'cnnbrasil.com.br', 'bbc.com',
  'gov.br', 'bcb.gov.br', 'receita.fazenda.gov.br', 'sebrae.com.br', 'serasa.com.br', 'b3.com.br', 'anbima.com.br',
  'wikipedia.org', 'maps.google.com',
] as const;

export const isTrusted = (url: string): boolean => {
  const host = new URL(url).hostname.toLowerCase();
  return TRUSTED_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
};
const SNIPPET = 280;

export const safeUrl = (raw: string | undefined): string | null => {
  try {
    const u = new URL(raw ?? '');
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
};

export class TavilySearch extends WebSearch {
  readonly enabled = true;

  constructor(private readonly apiKey: string) {
    super();
  }

  async search(query: string, { recent = false } = {}): Promise<WebResult> {
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({
        query,
        search_depth: 'basic',
        max_results: MAX_HITS,
        include_answer: 'basic',
        country: 'brazil',
        include_domains: TRUSTED_DOMAINS,
        ...(recent && { time_range: 'week' }),
      }),
      signal: AbortSignal.timeout(12_000),
    }).catch(() => {
      throw new WebSearchUnavailableError('A pesquisa não respondeu');
    });
    if (!response.ok) throw new WebSearchUnavailableError(`Pesquisa indisponível (HTTP ${response.status})`);

    const body = (await response.json()) as TavilyResponse;
    const hits = (body.results ?? []).flatMap((r): WebHit[] => {
      const url = safeUrl(r.url);
      return url && isTrusted(url) ? [{ title: (r.title ?? new URL(url).hostname).slice(0, 120), url, snippet: (r.content ?? '').slice(0, SNIPPET) }] : [];
    });
    return { answer: (body.answer ?? '').trim(), hits };
  }
}
