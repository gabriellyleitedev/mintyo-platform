import { Injectable } from '@nestjs/common';
import { cleanName, normalizeName } from '../../common/text/normalize-name.js';
import { chargeMessage, rescheduleProblem } from '../../domain/bills.js';
import { isIsoDate, todayIn } from '../../domain/dates.js';
import { HORIZONS, type Horizon } from '../../domain/forecast.js';
import { MAX_AMOUNT_CENTS, type Cents } from '../../domain/money.js';
import { isIsoMonth } from '../../domain/result.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { PaymentMethod, TransactionStatus, TransactionType } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { DashboardService } from '../dashboard/dashboard.service.js';
import { toDbDate, toTransactionResponse, transactionInclude, type TransactionResponse } from '../transactions/transaction.mapper.js';
import type { AiTool, AiToolCall } from './ai-provider.js';
import { WebSearch } from './web-search.js';
import { buildCard, CARD_KINDS, MAX_CARDS, type CardKind, type ScreenCard } from './assistant.cards.js';
import { cleanMemoryName, MAX_MEMORIES, MEMORY_KINDS, memoryProblem, sameMemory } from './assistant.memory.js';

export const PAGES = ['overview', 'ai_center', 'new_transaction', 'bills', 'balance', 'result', 'forecast', 'settings'] as const;
export type Page = (typeof PAGES)[number];

/** Pontos da tela que o Assistente pode tocar ou mostrar, na ordem pedida (a tela marca com data-assistente) */
export const TARGETS = [
  'forecast.horizon-30', 'forecast.horizon-60', 'forecast.horizon-90', 'forecast.horizon-180',
  'forecast.chart', 'forecast.alerts', 'forecast.upcoming',
  'overview.balance', 'overview.queue', 'overview.chart',
  'bills.receivable', 'bills.payable', 'bills.customers', 'bills.suppliers',
] as const;
export type Target = (typeof TARGETS)[number];

export interface TransactionDraft {
  type: TransactionType;
  status: TransactionStatus;
  amountCents: Cents;
  date: string;
  paymentMethod: PaymentMethod;
  account: string;
  category: string;
  contact: string;
  description: string;
}

export interface Bill {
  id: string;
  type: TransactionType;
  amountCents: Cents;
  date: string;
  category: string;
  account: string;
  contact: string;
  description: string;
}

/** O que a tela faz depois da resposta. Gravar sempre passa pelo Confirmar da pessoa. */
export type AssistantAction =
  | { type: 'navigate'; page: Page; steps: Target[] }
  | { type: 'confirm_transaction'; draft: TransactionDraft }
  | { type: 'confirm_settle'; bill: Bill }
  | { type: 'confirm_reschedule'; bill: Bill; date: string }
  | { type: 'charge_message'; bill: Bill; message: string }
  | { type: 'show'; cards: ScreenCard[] }
  | { type: 'theme'; theme: 'light' | 'dark' }
  | { type: 'present' };

const LIST_LIMIT = 30;
const CENT_FIELDS = new Set(['balance', 'monthChange', 'income', 'expenses', 'result', 'total', 'amount', 'endBalance']);
const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

const reais = (cents: Cents) => cents / 100;

const brief = (t: TransactionResponse) => ({
  id: t.id,
  date: t.date,
  type: t.type,
  status: t.status,
  amount: reais(t.amountCents),
  category: t.category.name,
  account: t.account.name,
  contact: t.contact?.name,
  paymentMethod: t.paymentMethod,
  description: t.description ?? undefined,
});

export const toolsFor = (usage: 'BUSINESS' | 'PERSONAL'): readonly AiTool[] => (usage === 'PERSONAL' ? TOOLS.filter((t) => t.name !== 'charge_message') : TOOLS);

export const TOOLS: readonly AiTool[] = [
  {
    name: 'search_web',
    description:
      'Pesquisa na internet para fatos atuais, comparar preços entre lojas e achar alternativas ou que você não sabe: notícias, preços de mercado, leis e prazos, taxas, endereços e negócios de uma cidade, dicas de lugares. Para "perto de mim", use só a cidade que a pessoa contou. Nunca para os dados financeiros dela, que vêm das outras ferramentas. Os links dos resultados aparecem na tela da pessoa. Use com moderação: cada pesquisa tem limite.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'O que pesquisar, bem específico, em português. Para comparar preço, cite o produto exato e as lojas' },
        recent: { type: 'boolean', description: 'true para só resultados da última semana (promoções, notícias)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_overview',
    description: 'Saldo de hoje, entradas e saídas do mês, contas atrasadas / que vencem hoje / nos próximos 7 dias e últimos lançamentos.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'list_transactions',
    description: `Busca lançamentos (no máximo ${LIST_LIMIT}, do mais novo para o mais antigo). Use para perguntas sobre gastos ou recebimentos específicos.`,
    parameters: {
      type: 'object',
      properties: {
        from: { type: 'string', description: 'Data inicial AAAA-MM-DD' },
        to: { type: 'string', description: 'Data final AAAA-MM-DD' },
        type: { type: 'string', enum: Object.values(TransactionType) },
        status: { type: 'string', enum: Object.values(TransactionStatus), description: 'COMPLETED = pago/recebido, PENDING = a pagar/receber' },
        search: { type: 'string', description: 'Parte do nome do cliente ou fornecedor, da categoria, do banco ou da descrição' },
      },
    },
  },
  {
    name: 'get_month_result',
    description: 'Resultado (DRE) de um mês: receitas e despesas pagas por categoria, lucro, margem, comparação com o mês anterior e frases de análise.',
    parameters: { type: 'object', properties: { month: { type: 'string', description: 'AAAA-MM. Padrão: mês atual' } } },
  },
  {
    name: 'get_forecast',
    description: 'Fluxo de caixa projetado: saldo previsto, o dia de menor saldo, contas previstas e avisos (vai faltar dinheiro, contas atrasadas).',
    parameters: { type: 'object', properties: { days: { type: 'integer', description: `Dias para a frente: ${HORIZONS.join(', ')}. Padrão: 30` } } },
  },
  {
    name: 'get_balance_history',
    description: 'Evolução do saldo mês a mês, reserva (quantos meses de custo o saldo cobre), metas alcançadas, contas que se repetem e melhor/pior mês.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'get_today',
    description: 'O que fazer agora para não perder dinheiro: cada item traz o quê, por quê, o melhor a fazer e quanto está em jogo (cliente atrasado, vai faltar caixa, conta que ficou mais cara, gasto acima do normal, juros perdidos). Também o dinheiro recuperado no mês depois de cobrar.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'get_ai_center',
    description: 'Central da IA: o que você lançou para a pessoa nos últimos 30 dias, suas sugestões com o porquê (saldo negativo ou baixo, gasto que subiu, lucro do último mês) e as contas atrasadas ou da semana esperando a pessoa marcar como pagas. Use quando pedirem sugestões, o que fazer ou o que está pendente.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'show_cards',
    description:
      `Traz cards com números para a tela, em volta de você, enquanto fala. Use quando a pessoa pedir para ver, mostrar ou comparar, ou quando o número fica mais claro visto do que falado (no máximo ${MAX_CARDS}). Não use em toda resposta. ` +
      'balance = saldo de hoje; month_result = entradas, saídas e lucro do mês; top_expenses = para onde foi o dinheiro no mês; cash_forecast = como o caixa anda nos próximos 30 dias; pending = contas atrasadas e da semana; suggestions = suas sugestões da Central da IA.',
    parameters: {
      type: 'object',
      properties: {
        cards: { type: 'array', items: { type: 'string', enum: [...CARD_KINDS] } },
        month: { type: 'string', description: 'AAAA-MM para month_result e top_expenses. Padrão: mês atual' },
      },
      required: ['cards'],
    },
  },
  {
    name: 'remember',
    description:
      'Guarda algo duradouro para as próximas conversas. call_me = como a pessoa quer ser chamada; my_name = como ela quer te chamar ("Mintyo" volta ao normal); ' +
      'fact = algo sobre ela, o negócio ou o jeito que prefere as coisas, numa frase curta na terceira pessoa (ex.: "O maior cliente é a Loja Bela Vista"). Nunca guarde números do dia a dia, documentos, cartões ou senhas.',
    parameters: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: [...MEMORY_KINDS] },
        value: { type: 'string', description: 'O nome ou a anotação' },
      },
      required: ['kind', 'value'],
    },
  },
  {
    name: 'forget',
    description: 'Esquece uma anotação, pelo id que aparece entre colchetes no que você sabe sobre a pessoa.',
    parameters: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
  },
  {
    name: 'list_accounts_and_categories',
    description: 'Bancos e categorias que a pessoa já usa. Consulte antes de propor um lançamento para usar os nomes certos.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'propose_transaction',
    description: 'Prepara um lançamento para a pessoa CONFIRMAR na tela (nada é gravado antes disso). Diga na resposta que é só tocar em Confirmar.',
    parameters: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: Object.values(TransactionType), description: 'INCOME = entrada, EXPENSE = saída, INVESTMENT = investimento' },
        status: { type: 'string', enum: Object.values(TransactionStatus), description: 'COMPLETED se já foi pago/recebido, PENDING se é para o futuro' },
        amount: { type: 'number', description: 'Valor em reais, maior que zero (ex.: 120.5)' },
        date: { type: 'string', description: 'AAAA-MM-DD. Padrão: hoje' },
        category: { type: 'string', description: 'Categoria. Use uma que já existe só se for exatamente do mesmo tipo de gasto/receita; se não houver, crie um nome curto e claro (ex.: conta de luz = Energia)' },
        account: { type: 'string', description: 'Nome do banco. Padrão: o banco principal da pessoa' },
        contact: { type: 'string', description: 'Cliente (entrada) ou fornecedor (saída), se a pessoa disser. Só o nome da empresa ou pessoa' },
        paymentMethod: { type: 'string', enum: Object.values(PaymentMethod) },
        description: { type: 'string', description: 'Texto curto opcional' },
      },
      required: ['type', 'amount', 'category'],
    },
  },
  {
    name: 'settle_bill',
    description: 'Prepara para a pessoa CONFIRMAR que uma conta pendente foi paga (saída) ou recebida (entrada). Use o id que veio das outras ferramentas. Nada muda antes do Confirmar.',
    parameters: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
  },
  {
    name: 'reschedule_bill',
    description: 'Prepara para a pessoa CONFIRMAR uma nova data de vencimento para uma conta pendente (hoje ou depois, até um ano). Nada muda antes do Confirmar.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'string' }, date: { type: 'string', description: 'Nova data AAAA-MM-DD' } },
      required: ['id', 'date'],
    },
  },
  {
    name: 'charge_message',
    description: 'Escreve uma mensagem educada de cobrança de uma entrada pendente (a receber), para a pessoa revisar e mandar pelo WhatsApp. A mensagem aparece na tela: não leia ela inteira em voz alta.',
    parameters: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
  },
  {
    name: 'present_panel',
    description: 'Apresenta o painel inteiro: a tela passa por cada área com o cursor enquanto a voz explica. Use quando a pessoa pedir para mostrar o painel, o sistema, um tour ou o que você faz. Responda só com uma frase curta, a explicação já vem junto.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'change_theme',
    description: 'Troca a aparência da tela entre o modo claro e o escuro.',
    parameters: { type: 'object', properties: { theme: { type: 'string', enum: ['light', 'dark'] } }, required: ['theme'] },
  },
  {
    name: 'open_page',
    description:
      'Abre uma tela do sistema na frente da pessoa: overview (Visão Geral), ai_center (Central da IA), new_transaction (Movimentações: lançar e ver tudo o que entrou e saiu), bills (Contas: a receber, a pagar, clientes e fornecedores), balance (Caixa: evolução do saldo), result (Resultado/DRE e exportar para o contador), forecast (Caixa: fluxo projetado), settings (Configurações). ' +
      'Use sempre que a pessoa pedir para ir, ver ou mostrar algo. Em steps, diga o que tocar e mostrar na tela, na ordem (ex.: forecast.horizon-60 e depois forecast.upcoming). Os dados você pega com as outras ferramentas.',
    parameters: {
      type: 'object',
      properties: {
        page: { type: 'string', enum: [...PAGES] },
        steps: { type: 'array', items: { type: 'string', enum: [...TARGETS] }, description: 'Opcional, até 4' },
      },
      required: ['page'],
    },
  },
];

export interface ToolOutcome {
  value: unknown;
  action?: AssistantAction;
}

const LIMITE_BUSCAS_POR_DIA = 15;

const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const oneOf = <T extends string>(v: unknown, values: readonly T[]) => (values.includes(v as T) ? (v as T) : undefined);

@Injectable()
export class AssistantTools {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dashboard: DashboardService,
    private readonly web: WebSearch,
  ) {}

  private readonly buscas = new Map<string, { dia: string; total: number }>();

  private async pesquisar(userId: string, a: Record<string, unknown>): Promise<ToolOutcome> {
    const pergunta = str(a.query)?.slice(0, 300);
    if (!pergunta) return { value: { error: 'Faltou o que pesquisar' } };
    const dia = new Date().toISOString().slice(0, 10);
    const uso = this.buscas.get(userId);
    const total = uso?.dia === dia ? uso.total : 0;
    if (total >= LIMITE_BUSCAS_POR_DIA) return { value: { error: 'Já fiz muitas pesquisas hoje; diga que amanhã dá para pesquisar de novo e ajude com o que sabe' } };
    this.buscas.set(userId, { dia, total: total + 1 });
    try {
      const { answer, hits } = await this.web.search(pergunta, { recent: a.recent === true });
      if (!hits.length && !answer) return { value: { error: 'A pesquisa não achou nada útil' } };
      const links = hits.map((h) => ({ title: h.title, url: h.url, host: new URL(h.url).hostname.replace(/^www\./, '') }));
      return {
        value: { answer, results: hits.map((h) => ({ title: h.title, site: new URL(h.url).hostname, snippet: h.snippet })), linksOnScreen: links.length > 0 },
        ...(links.length && { action: { type: 'show', cards: [{ kind: 'links', links }] } }),
      };
    } catch {
      return { value: { error: 'A pesquisa não está disponível agora' } };
    }
  }

  async run(userId: string, call: AiToolCall): Promise<ToolOutcome> {
    const a = call.args;
    switch (call.name) {
      case 'get_overview':
        return { value: await this.overview(userId) };
      case 'list_transactions':
        return { value: await this.list(userId, a) };
      case 'get_month_result':
        return { value: await this.result(userId, a.month) };
      case 'get_forecast':
        return { value: await this.forecast(userId, a.days) };
      case 'get_balance_history':
        return { value: await this.history(userId) };
      case 'get_today':
        return { value: await this.today(userId) };
      case 'get_ai_center':
        return { value: await this.aiCenter(userId) };
      case 'show_cards':
        return this.showCards(userId, a);
      case 'remember':
        return { value: await this.remember(userId, a) };
      case 'forget': {
        const id = str(a.id);
        const { count } = id && isUuid(id) ? await this.prisma.assistantMemory.deleteMany({ where: { id, userId } }) : { count: 0 };
        return { value: count ? { forgotten: true } : { error: 'Anotação não encontrada' } };
      }
      case 'search_web':
        return this.pesquisar(userId, a);
      case 'list_accounts_and_categories':
        return { value: await this.catalog(userId) };
      case 'propose_transaction':
        return this.propose(userId, a);
      case 'settle_bill':
      case 'reschedule_bill':
      case 'charge_message':
        return this.billAction(userId, call.name, a);
      case 'present_panel':
        return { value: { presenting: true }, action: { type: 'present' } };
      case 'change_theme': {
        const theme = a.theme === 'light' ? 'light' : 'dark';
        return { value: { theme }, action: { type: 'theme', theme } };
      }
      case 'open_page': {
        const page = oneOf(a.page, PAGES);
        if (!page) return { value: { error: 'Tela desconhecida' } };
        const steps = [...new Set(Array.isArray(a.steps) ? a.steps : [])]
          .map((t) => oneOf(t, TARGETS))
          .filter((t): t is Target => !!t && t.startsWith(`${page}.`))
          .slice(0, 4);
        return { value: { opened: page, showing: steps }, action: { type: 'navigate', page, steps } };
      }
      default:
        return { value: { error: `Ferramenta desconhecida: ${call.name}` } };
    }
  }

  async snapshot(userId: string) {
    const [o, t] = await Promise.all([this.dashboard.overview(userId), this.dashboard.today(userId)]);
    return {
      balance: reais(o.balance),
      thisMonth: { income: reais(o.month.income), expenses: reais(o.month.expenses), result: reais(o.month.result) },
      overdue: { count: o.pending.overdue.items.length, total: reais(o.pending.overdue.total) },
      dueToday: { count: o.pending.dueToday.items.length, total: reais(o.pending.dueToday.total) },
      next7Days: { count: o.pending.next7Days.items.length, total: reais(o.pending.next7Days.total) },
      verdict: `${t.verdict.title}. ${t.verdict.detail}`,
      recoveredThisMonth: reais(t.recovered.month),
      topActions: t.actions.slice(0, 3).map((a) => `${a.title}. Por quê: ${a.why} Melhor a fazer: ${a.todo}`),
    };
  }

  private async overview(userId: string) {
    const o = await this.dashboard.overview(userId);
    const group = (g: { items: TransactionResponse[]; total: Cents }) => ({ total: reais(g.total), items: g.items.slice(0, 10).map(brief) });
    return {
      today: o.date,
      hasTransactions: o.hasTransactions,
      balance: reais(o.balance),
      changeSinceLastMonth: reais(o.monthChange),
      thisMonth: { income: reais(o.month.income), expenses: reais(o.month.expenses), investments: reais(o.month.investments), result: reais(o.month.result) },
      pending: { overdue: group(o.pending.overdue), dueToday: group(o.pending.dueToday), next7Days: group(o.pending.next7Days) },
      recent: o.recent.map(brief),
    };
  }

  private async list(userId: string, a: Record<string, unknown>) {
    const from = str(a.from), to = str(a.to), search = str(a.search)?.slice(0, 60);
    const where: Prisma.TransactionWhereInput = {
      userId,
      deletedAt: null,
      type: oneOf(a.type, Object.values(TransactionType)),
      status: oneOf(a.status, Object.values(TransactionStatus)),
      date: { gte: from && isIsoDate(from) ? toDbDate(from) : undefined, lte: to && isIsoDate(to) ? toDbDate(to) : undefined },
      OR: search
        ? [
            { description: { contains: search, mode: 'insensitive' } },
            { category: { normalizedName: { contains: normalizeName(search) } } },
            { account: { normalizedName: { contains: normalizeName(search) } } },
            { contact: { normalizedName: { contains: normalizeName(search) } } },
          ]
        : undefined,
    };
    const [cards, bills] = await Promise.all([
      this.prisma.account.findMany({ where: { userId, kind: 'CREDIT_CARD' }, select: { id: true } }),
      this.prisma.transaction.findMany({
        where: { userId, deletedAt: null, status: 'PENDING', externalId: { endsWith: ':fatura' } },
        select: { description: true, amountCents: true, date: true },
      }),
    ]);
    const onCard = new Set(cards.map((c) => c.id));
    const [rows, count, sums] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({ where, include: transactionInclude, orderBy: [{ date: 'desc' }, { id: 'desc' }], take: LIST_LIMIT }),
      this.prisma.transaction.count({ where }),
      this.prisma.transaction.groupBy({ by: ['type'], where: { ...where, transfer: false }, _sum: { amountCents: true }, orderBy: { type: 'asc' } }),
    ]);
    const totals = Object.fromEntries(sums.map((s) => [s.type, reais(Number(s._sum?.amountCents ?? 0))]));
    const items = rows.map((r) => {
      const item = brief(toTransactionResponse(r));
      return onCard.has(r.accountId) ? { ...item, status: undefined, onCreditCard: true } : item;
    });
    return {
      count,
      shown: rows.length,
      totalsByType: totals,
      items,
      ...(cards.length && {
        creditCardRule:
          'Itens com onCreditCard não são pagos um a um e não vencem sozinhos: são quitados pela fatura, que a pessoa pode pagar antes do vencimento. A data de uma parcela não é a data em que ela comprou. Nunca diga que uma compra do cartão está pendente ou venceu, nem ofereça marcar como paga. O banco não informa quais parcelas já foram pagas: responda com o que está em openCardBills.',
        openCardBills: bills.map((b) => ({ name: b.description, amount: reais(Number(b.amountCents)), dueDate: b.date.toISOString().slice(0, 10) })),
      }),
    };
  }

  private async result(userId: string, month: unknown) {
    const m = typeof month === 'string' && isIsoMonth(month) ? month : undefined;
    const r = await this.dashboard.result(userId, m);
    const lines = (s: { total: Cents; byCategory: { category: string; amount: Cents }[] }) => ({
      total: reais(s.total),
      byCategory: s.byCategory.map((l) => ({ category: l.category, amount: reais(l.amount) })),
    });
    return {
      month: r.month,
      income: lines(r.income),
      expenses: lines(r.expenses),
      investments: reais(r.investments),
      profit: reais(r.result),
      marginPercent: r.marginPercent,
      previousMonth: { month: r.previous.month, income: reais(r.previous.income), expenses: reais(r.previous.expenses), profit: reais(r.previous.result) },
      insights: r.insights.map((i) => `${i.title}. ${i.detail}`),
    };
  }

  private async forecast(userId: string, days: unknown) {
    const pedido = Number(days);
    const horizon: Horizon = HORIZONS.includes(pedido as Horizon) ? (pedido as Horizon) : 30;
    const f = await this.dashboard.forecast(userId, horizon);
    return {
      today: f.today,
      until: f.until,
      balanceToday: reais(f.balance),
      balanceAtEnd: reais(f.endBalance),
      lowest: { date: f.lowest.date, balance: reais(f.lowest.balance) },
      expectedIncome: reais(f.income.total),
      expectedExpenses: reais(f.expenses.total),
      confidencePercent: f.confidence,
      alerts: f.alerts.map((al) => `${al.title}. ${al.detail}`),
      upcoming: f.items.slice(0, 20).map((i) => ({
        date: i.date, type: i.type, category: i.category, amount: reais(i.amount), certainty: i.certainty, overdue: i.overdue,
      })),
    };
  }

  private async history(userId: string) {
    const { journey: j } = await this.dashboard.journey(userId);
    if (!j) return { hasTransactions: false };
    return {
      since: j.start,
      balance: reais(j.balance),
      growth: reais(j.growth),
      growthPercent: j.growthPercent,
      lastMonths: j.months.slice(-12).map((m) => ({ month: m.month, income: reais(m.income), expenses: reais(m.expenses), result: reais(m.result), endBalance: reais(m.endBalance) })),
      reserve: { monthlyCost: reais(j.reserve.monthlyCost), monthsCovered: j.reserve.monthsCovered },
      milestonesReached: j.milestones.filter((m) => m.reached).map((m) => m.kind),
      recurring: j.recurring.map((r) => ({ category: r.category, amount: reais(r.amount), nextDate: r.date })),
      bestMonth: j.achievements.bestMonth && { month: j.achievements.bestMonth.month, result: reais(j.achievements.bestMonth.result) },
      worstMonth: j.achievements.worstMonth && { month: j.achievements.worstMonth.month, result: reais(j.achievements.worstMonth.result) },
    };
  }

  private async today(userId: string) {
    const t = await this.dashboard.today(userId);
    return {
      verdict: `${t.verdict.title}. ${t.verdict.detail}`,
      recoveredThisMonth: reais(t.recovered.month),
      inCollection: reais(t.recovered.charging),
      actions: t.actions.map((a) => ({ what: a.title, why: a.why, bestToDo: a.todo, atStake: reais(a.amount), bills: a.items.map((i) => ({ id: i.id, name: i.name, amount: reais(i.amount), date: i.date })) })),
    };
  }

  private async aiCenter(userId: string) {
    const c = await this.dashboard.aiCenter(userId);
    return {
      today: c.today,
      doneLast30Days: { count: c.done.count, income: reais(c.done.income), expenses: reais(c.done.expenses), allTime: c.done.allTime },
      suggestions: c.suggestions.map((s) => `${s.title}. ${s.detail}`),
      waitingApproval: c.approvals.map((a) => ({ kind: a.kind, category: a.category, amount: reais(a.amount), date: a.date, daysLate: a.daysLate })),
    };
  }

  private async showCards(userId: string, a: Record<string, unknown>): Promise<ToolOutcome> {
    const kinds = [...new Set(Array.isArray(a.cards) ? a.cards : [])]
      .map((k) => oneOf(k, CARD_KINDS))
      .filter((k): k is CardKind => !!k)
      .slice(0, MAX_CARDS);
    if (!kinds.length) return { value: { error: `Escolha entre: ${CARD_KINDS.join(', ')}` } };
    const month = typeof a.month === 'string' && isIsoMonth(a.month) ? a.month : undefined;
    const cards = await Promise.all(kinds.map((kind) => buildCard(this.dashboard, userId, kind, month)));
    return { value: { shown: kinds, onScreen: JSON.parse(JSON.stringify(cards, (k, v: unknown) => (CENT_FIELDS.has(k) && typeof v === 'number' ? reais(v) : v))) as unknown }, action: { type: 'show', cards } };
  }

  private async remember(userId: string, a: Record<string, unknown>) {
    const kind = oneOf(a.kind, MEMORY_KINDS);
    const value = str(a.value) ?? '';
    if (kind === 'call_me' || kind === 'my_name') {
      const name = cleanMemoryName(value);
      if (!name) return { error: 'Nome inválido: use só letras, até 30' };
      const assistantName = name.toLocaleLowerCase('pt-BR') === 'mintyo' ? null : name;
      const data = kind === 'call_me' ? { nickname: name } : { assistantName };
      await this.prisma.userSettings.upsert({ where: { userId }, update: data, create: { userId, ...data } });
      return { saved: kind, name: kind === 'my_name' ? (assistantName ?? 'Mintyo') : name };
    }
    if (kind !== 'fact') return { error: `Tipo inválido: ${MEMORY_KINDS.join(', ')}` };
    const problem = memoryProblem(value);
    if (problem) return { error: problem };
    const existing = await this.prisma.assistantMemory.findMany({ where: { userId }, select: { content: true } });
    if (existing.some((m) => sameMemory(m.content, value))) return { saved: 'fact', alreadyKnown: true };
    if (existing.length >= MAX_MEMORIES) return { error: 'Memória cheia: peça para a pessoa escolher algo para esquecer' };
    const { id } = await this.prisma.assistantMemory.create({ data: { userId, content: value.trim() }, select: { id: true } });
    return { saved: 'fact', id };
  }

  private async catalog(userId: string) {
    const [accounts, categories] = await this.prisma.$transaction([
      this.prisma.account.findMany({ where: { userId }, select: { name: true }, orderBy: { name: 'asc' } }),
      this.prisma.category.findMany({ where: { userId }, select: { name: true, type: true }, orderBy: { name: 'asc' } }),
    ]);
    return { accounts: accounts.map((x) => x.name), categories: categories.map((c) => ({ name: c.name, type: c.type })) };
  }

  // Confere que a conta é da pessoa e está pendente; quem grava é a tela, depois do Confirmar
  private async billAction(userId: string, name: 'settle_bill' | 'reschedule_bill' | 'charge_message', a: Record<string, unknown>): Promise<ToolOutcome> {
    const id = str(a.id);
    const row = id && isUuid(id) ? await this.prisma.transaction.findFirst({ where: { id, userId, deletedAt: null }, include: transactionInclude }) : null;
    if (!row) return { value: { error: 'Conta não encontrada' } };
    const t = toTransactionResponse(row);
    if (t.status !== 'PENDING') return { value: { error: t.type === 'INCOME' ? 'Essa entrada já foi recebida' : 'Essa conta já foi paga' } };
    const bill: Bill = { id: t.id, type: t.type, amountCents: t.amountCents, date: t.date, category: t.category.name, account: t.account.name, contact: t.contact?.name ?? '', description: t.description ?? '' };
    const shown = { ...bill, amount: reais(bill.amountCents), amountCents: undefined };

    if (name === 'settle_bill') return { value: { prepared: true, waitingConfirmation: true, ...shown }, action: { type: 'confirm_settle', bill } };

    const settings = await this.prisma.userSettings.findUnique({ where: { userId }, select: { timezone: true, businessName: true } });
    const today = todayIn(settings?.timezone ?? DEFAULT_TIMEZONE);
    if (name === 'reschedule_bill') {
      const date = str(a.date) ?? '';
      const problem = rescheduleProblem(t.date, date, today);
      if (problem) return { value: { error: problem } };
      return { value: { prepared: true, waitingConfirmation: true, ...shown, newDate: date }, action: { type: 'confirm_reschedule', bill, date } };
    }

    if (t.type !== 'INCOME') return { value: { error: 'Só dá para cobrar uma entrada a receber' } };
    const message = chargeMessage({ amount: bill.amountCents, dueDate: t.date, today, reference: bill.description || bill.category, businessName: settings?.businessName, contact: bill.contact });
    return { value: { prepared: true, shownOnScreen: true, message, ...shown }, action: { type: 'charge_message', bill, message } };
  }

  // Só monta o rascunho e confere os valores; quem grava é a tela, depois do "Confirmar".
  private async propose(userId: string, a: Record<string, unknown>): Promise<ToolOutcome> {
    const type = oneOf(a.type, Object.values(TransactionType));
    const amountCents = typeof a.amount === 'number' ? Math.round(a.amount * 100) : NaN;
    const category = cleanName(str(a.category) ?? '');
    if (!type) return { value: { error: 'Tipo inválido' } };
    if (!Number.isSafeInteger(amountCents) || amountCents < 1 || amountCents > MAX_AMOUNT_CENTS) return { value: { error: 'Valor inválido' } };
    if (!category || category.length > 60) return { value: { error: 'Categoria inválida' } };

    const settings = await this.prisma.userSettings.findUnique({
      where: { userId },
      select: { timezone: true, defaultPaymentMethod: true, defaultAccount: { select: { name: true } } },
    });
    const today = todayIn(settings?.timezone ?? DEFAULT_TIMEZONE);
    const date = str(a.date);
    if (date && !isIsoDate(date)) return { value: { error: 'Data inválida, use AAAA-MM-DD' } };

    let account = cleanName(str(a.account) ?? '');
    if (!account) {
      account = settings?.defaultAccount?.name ?? (await this.prisma.account.findFirst({ where: { userId }, select: { name: true }, orderBy: { createdAt: 'asc' } }))?.name ?? '';
    }
    if (!account || account.length > 60) return { value: { error: 'Diga em qual banco' } };

    const draft: TransactionDraft = {
      type,
      status: oneOf(a.status, Object.values(TransactionStatus)) ?? (date && date > today ? 'PENDING' : 'COMPLETED'),
      amountCents,
      date: date ?? today,
      paymentMethod: oneOf(a.paymentMethod, Object.values(PaymentMethod)) ?? settings?.defaultPaymentMethod ?? 'PIX',
      account,
      category,
      contact: cleanName(str(a.contact) ?? '').slice(0, 60),
      description: (str(a.description) ?? '').slice(0, 200),
    };
    return { value: { prepared: true, waitingConfirmation: true, ...draft, amount: reais(amountCents), amountCents: undefined }, action: { type: 'confirm_transaction', draft } };
  }
}
