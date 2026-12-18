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
      return url ? [{ title: (r.title ?? new URL(url).hostname).slice(0, 120), url, snippet: (r.content ?? '').slice(0, SNIPPET) }] : [];
    });
    return { answer: (body.answer ?? '').trim(), hits };
  }
}
