import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { DashboardService } from '../dashboard/dashboard.service.js';
import { AssistantTools } from './assistant.tools.js';
import { TavilySearch, WebSearch, WebSearchUnavailableError, type WebResult } from './web-search.js';

class Busca extends WebSearch {
  readonly enabled = true;
  readonly search = vi.fn<(q: string, o?: { recent?: boolean }) => Promise<WebResult>>();
}

function montar() {
  const web = new Busca();
  const tools = new AssistantTools({} as PrismaService, {} as DashboardService, web);
  const pesquisar = (userId: string, args: Record<string, unknown>) => tools.run(userId, { name: 'search_web', args });
  return { web, pesquisar };
}

const ACHADO: WebResult = { answer: 'Mais barato na Amazon.', hits: [{ title: 'Soundcore P40i', url: 'https://www.amazon.com.br/p40i', snippet: 'R$ 279' }] };

describe('search_web', () => {
  it('devolve o resumo ao modelo e os links para a tela', async () => {
    const { web, pesquisar } = montar();
    web.search.mockResolvedValue(ACHADO);
    const saida = await pesquisar('u', { query: 'soundcore p40i preço', recent: true });
    expect(web.search).toHaveBeenCalledWith('soundcore p40i preço', { recent: true });
    expect(saida.value).toMatchObject({ answer: 'Mais barato na Amazon.', linksOnScreen: true });
    expect(saida.action).toEqual({ type: 'show', cards: [{ kind: 'links', links: [{ title: 'Soundcore P40i', url: 'https://www.amazon.com.br/p40i', host: 'amazon.com.br' }] }] });
  });

  it('sem pergunta não pesquisa, e falha vira aviso em vez de erro', async () => {
    const { web, pesquisar } = montar();
    expect((await pesquisar('u', { query: '  ' })).value).toEqual({ error: 'Faltou o que pesquisar' });
    web.search.mockRejectedValue(new WebSearchUnavailableError('cota'));
    expect((await pesquisar('u', { query: 'algo' })).value).toEqual({ error: 'A pesquisa não está disponível agora' });
  });

  it('limita as pesquisas por pessoa no dia', async () => {
    const { web, pesquisar } = montar();
    web.search.mockResolvedValue(ACHADO);
    for (let i = 0; i < 15; i++) await pesquisar('u', { query: `p${i}` });
    expect(((await pesquisar('u', { query: 'mais uma' })).value as { error: string }).error).toMatch(/muitas pesquisas/);
    expect((await pesquisar('outra', { query: 'oi' })).action).toBeDefined();
    expect(web.search).toHaveBeenCalledTimes(16);
  });
});

describe('TavilySearch', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lê resposta e links, descarta endereços que não são http e sites fora da lista confiável, e pede só a última semana quando recent', async () => {
    const fetchFalso = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        answer: 'ok',
        results: [
          { title: 'A', url: 'https://produto.mercadolivre.com.br/a', content: 'x' },
          { title: 'B', url: 'javascript:alert(1)', content: 'y' },
          { title: 'C', url: 'https://gamificationofwork.com/oferta', content: 'z' },
          { title: 'D', url: 'https://mercadolivre.com.br.golpe.com/x', content: 'w' },
          { url: 'nao é url' },
        ],
      })),
    );
    vi.stubGlobal('fetch', fetchFalso);
    const r = await new TavilySearch('chave-de-teste-123').search('tênis samba', { recent: true });
    expect(r).toEqual({ answer: 'ok', hits: [{ title: 'A', url: 'https://produto.mercadolivre.com.br/a', snippet: 'x' }] });
    const corpo = JSON.parse((fetchFalso.mock.calls[0] as [string, { body: string }])[1].body) as Record<string, unknown>;
    expect(corpo).toMatchObject({ query: 'tênis samba', time_range: 'week', country: 'brazil' });
    expect(corpo.include_domains).toContain('amazon.com.br');
  });

  it('resposta de erro vira indisponível', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 429 })));
    await expect(new TavilySearch('chave-de-teste-123').search('x')).rejects.toBeInstanceOf(WebSearchUnavailableError);
  });
});
