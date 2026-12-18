import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { DashboardService } from '../dashboard/dashboard.service.js';
import { AiProvider, AiUnavailableError, type WebAnswer } from './ai-provider.js';
import { AssistantTools } from './assistant.tools.js';

class Busca extends AiProvider {
  readonly enabled = true;
  readonly search = vi.fn<(q: string) => Promise<WebAnswer>>();
  generate() {
    return Promise.resolve({ text: '', calls: [] });
  }
}

function montar() {
  const ia = new Busca();
  const tools = new AssistantTools({} as PrismaService, {} as DashboardService, ia);
  const pesquisar = (userId: string, query: unknown) => tools.run(userId, { name: 'search_web', args: { query } });
  return { ia, pesquisar };
}

describe('search_web', () => {
  it('devolve a resposta com as fontes', async () => {
    const { ia, pesquisar } = montar();
    ia.search.mockResolvedValue({ text: 'A Selic está em 10%.', sources: ['bcb.gov.br'] });
    expect((await pesquisar('u', 'taxa selic hoje')).value).toEqual({ answer: 'A Selic está em 10%.', sources: ['bcb.gov.br'] });
    expect(ia.search).toHaveBeenCalledWith('taxa selic hoje');
  });

  it('sem pergunta não pesquisa, e falha da pesquisa vira aviso em vez de erro', async () => {
    const { ia, pesquisar } = montar();
    expect((await pesquisar('u', '  ')).value).toEqual({ error: 'Faltou o que pesquisar' });
    ia.search.mockRejectedValue(new AiUnavailableError('cota'));
    expect((await pesquisar('u', 'algo')).value).toEqual({ error: 'A pesquisa não está disponível agora' });
  });

  it('limita as pesquisas por pessoa no dia', async () => {
    const { ia, pesquisar } = montar();
    ia.search.mockResolvedValue({ text: 'ok', sources: [] });
    for (let i = 0; i < 15; i++) await pesquisar('u', `p${i}`);
    expect(((await pesquisar('u', 'mais uma')).value as { error: string }).error).toMatch(/muitas pesquisas/);
    expect((await pesquisar('outra', 'oi')).value).toEqual({ answer: 'ok', sources: [] });
    expect(ia.search).toHaveBeenCalledTimes(16);
  });
});
