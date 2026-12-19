import type { PluggyTransaction } from '../../domain/pluggy.js';

const BASE_URL = 'https://api.pluggy.ai';
const KEY_LIFETIME = 100 * 60_000;
const MAX_PAGES = 40;

export interface PluggyAccount {
  id: string;
  type: 'BANK' | 'CREDIT';
  subtype: string;
  name: string;
  balance: number;
  itemId: string;
  creditData?: { balanceDueDate?: string | null } | null;
}

export class PluggyUnavailableError extends Error {}

export interface PluggyConfig {
  clientId: string;
  clientSecret: string;
  itemIds: string[];
}

export class PluggyClient {
  private apiKey: { value: Promise<string>; expiresAt: number } | null = null;

  constructor(
    private readonly config: PluggyConfig,
    private readonly request: typeof fetch = fetch,
  ) {}

  async accounts(): Promise<PluggyAccount[]> {
    const lists = await Promise.all(this.config.itemIds.map((id) => this.get<{ results: PluggyAccount[] }>(`/accounts?itemId=${id}`)));
    return lists.flatMap((l) => l.results);
  }

  async transactions(accountId: string): Promise<PluggyTransaction[]> {
    const all: PluggyTransaction[] = [];
    let path: string | null = `/v2/transactions?accountId=${accountId}`;
    for (let page = 0; path && page < MAX_PAGES; page++) {
      const body: { results: PluggyTransaction[]; next: string | null } = await this.get(path);
      all.push(...body.results);
      path = body.next ? body.next.replace(BASE_URL, '') : null;
    }
    return all;
  }

  private async get<T>(path: string): Promise<T> {
    const response = await this.request(`${BASE_URL}${path}`, { headers: { 'X-API-KEY': await this.key() }, signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new PluggyUnavailableError(`A Pluggy respondeu ${response.status}`);
    return (await response.json()) as T;
  }

  private key(): Promise<string> {
    if (this.apiKey && Date.now() < this.apiKey.expiresAt) return this.apiKey.value;
    const value = this.authenticate();
    this.apiKey = { value, expiresAt: Date.now() + KEY_LIFETIME };
    value.catch(() => (this.apiKey = null));
    return value;
  }

  private async authenticate(): Promise<string> {
    const response = await this.request(`${BASE_URL}/auth`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ clientId: this.config.clientId, clientSecret: this.config.clientSecret }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new PluggyUnavailableError('A Pluggy não aceitou as credenciais');
    return ((await response.json()) as { apiKey: string }).apiKey;
  }
}
