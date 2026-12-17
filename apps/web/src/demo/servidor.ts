import { aiCenter } from '../../../api/src/domain/ai-center';
import { addDays, startOfMonth } from '../../../api/src/domain/dates';
import { forecast, type Horizon } from '../../../api/src/domain/forecast';
import { journey } from '../../../api/src/domain/journey';
import { todayBoard } from '../../../api/src/domain/today';
import { monthOf, monthResult } from '../../../api/src/domain/result';
import { balanceAt, balanceSeries, pendingByUrgency, periodTotals, weekSummary } from '../../../api/src/domain/overview';
import { ApiError, type RequestOptions } from '@/api/client';
import type { Account, AccountKind, AiCenter, Category, Contact, Forecast, JourneyResponse, MonthResult, Overview, Transaction, TransactionInput, TransactionPage, TransactionType } from '@/api/types';
import { dataLocalISO, type DataISO } from '@/domain/datas';
import { decodificarOfx, lerOfx } from '@/domain/ofx';
import { compararIdsDesc, novoIdLancamento } from '@/utils/id';

interface ItemTroca extends Omit<TransactionInput, 'accountId' | 'categoryId' | 'contactId'> {
  id: string;
  accountName: string;
  accountKind: AccountKind;
  categoryName: string;
  contactName?: string;
}

const mesmoNome = (a: string, b: string) => a.trim().toLocaleLowerCase('pt-BR') === b.trim().toLocaleLowerCase('pt-BR');
const naoExiste = () => new ApiError(404, 'Lançamento não encontrado');

export function criarServidorDemo(hoje: DataISO = dataLocalISO()) {
  let contas: Account[] = [];
  let categorias: Category[] = [];
  let contatos: Contact[] = [];
  let lancamentos: Transaction[] = [];
  const apagados = new Map<string, Transaction>();
  const importados = new Set<string>();
  const cobrancas = new Map<string, DataISO>();
  const pagoEm = new Map<string, DataISO>();

  const conta = (name: string, kind: AccountKind = 'BANK') => {
    let achada = contas.find((c) => mesmoNome(c.name, name));
    if (!achada) contas.push((achada = { id: crypto.randomUUID(), name: name.trim(), kind }));
    return achada;
  };
  const categoria = (type: TransactionType, name: string) => {
    let achada = categorias.find((c) => c.type === type && mesmoNome(c.name, name));
    if (!achada) categorias.push((achada = { id: crypto.randomUUID(), type, name: name.trim() }));
    return achada;
  };
  const contato = (name: string) => {
    let achado = contatos.find((c) => mesmoNome(c.name, name));
    if (!achado) contatos.push((achado = { id: crypto.randomUUID(), name: name.trim() }));
    return achado;
  };
  const montar = (id: string, dados: Omit<TransactionInput, 'accountId' | 'categoryId' | 'contactId'>, c: Account, k: Category, p: Contact | null = null): Transaction => {
    const agora = new Date().toISOString();
    return {
      id, type: dados.type, status: dados.status, amountCents: dados.amountCents, date: dados.date, paymentMethod: dados.paymentMethod,
      description: dados.description ?? null, origin: dados.origin ?? 'MANUAL', account: { id: c.id, name: c.name }, category: { id: k.id, name: k.name }, contact: p && { id: p.id, name: p.name }, createdAt: agora, updatedAt: agora,
    };
  };
  const montarPorId = (id: string, dados: TransactionInput, atual?: Transaction) => {
    const c = contas.find((x) => x.id === dados.accountId);
    const k = categorias.find((x) => x.id === dados.categoryId);
    const contactId = dados.contactId === undefined ? atual?.contact?.id : dados.contactId;
    const p = contactId ? contatos.find((x) => x.id === contactId) : null;
    if (!c || !k || p === undefined) throw new ApiError(400, 'Banco, categoria ou contato não encontrados');
    return montar(id, { ...dados, description: dados.description ?? atual?.description ?? undefined }, c, k, p);
  };
  const ordenados = () => [...lancamentos].sort((a, b) => b.date.localeCompare(a.date) || compararIdsDesc(a.id, b.id));
  const trocarLista = (itens: ItemTroca[]) => {
    const novos = itens.map((i) => montar(i.id, i, conta(i.accountName, i.accountKind), categoria(i.type, i.categoryName), i.contactName ? contato(i.contactName) : null));
    const ficam = new Set(itens.map((i) => i.id));
    lancamentos.filter((l) => !ficam.has(l.id)).forEach((l) => apagados.set(l.id, l));
    lancamentos = novos;
    const emUso = new Set(novos.flatMap((l) => [l.account.id, l.category.id]));
    contas = contas.filter((c) => emUso.has(c.id));
    categorias = categorias.filter((c) => emUso.has(c.id));
    contatos = contatos.filter((c) => novos.some((l) => l.contact?.id === c.id));
    return { total: novos.length };
  };

  const visaoGeral = (date: DataISO): Overview => {
    const inicio = startOfMonth(date);
    const balance = balanceAt(lancamentos, date);
    return {
      date,
      hasTransactions: lancamentos.length > 0,
      balance,
      monthChange: balance - balanceAt(lancamentos, addDays(inicio, -1)),
      month: periodTotals(lancamentos, inicio, date),
      balanceSeries: balanceSeries(lancamentos, date, 30),
      pending: pendingByUrgency(lancamentos, date),
      recent: ordenados().filter((l) => l.date <= date).slice(0, 4),
      week: { current: weekSummary(lancamentos, date), previous: weekSummary(lancamentos, addDays(date, -7)) },
    };
  };

  const resultado = (mes: string): MonthResult => {
    const comCategoria = lancamentos.map((l) => ({ ...l, category: l.category.name }));
    const primeiro = lancamentos.reduce<string | null>((menor, l) => (menor === null || l.date < menor ? l.date : menor), null);
    return { ...monthResult(comCategoria, mes), currentMonth: monthOf(hoje), firstMonth: primeiro && monthOf(primeiro) };
  };

  const comNomes = () => lancamentos.map((l) => ({ ...l, category: l.category.name, account: l.account.name }));
  const jornada = (): JourneyResponse => ({ journey: journey(comNomes(), hoje) });
  const central = (): AiCenter => aiCenter(comNomes().map((l) => ({ ...l, createdOn: l.date < hoje ? l.date : hoje })), hoje);
  const previsao = (dias: number): Forecast => forecast(comNomes(), hoje, ([30, 60, 90, 180].includes(dias) ? dias : 90) as Horizon);

  const hojeQuadro = () =>
    todayBoard(
      lancamentos.map((l) => ({
        ...l,
        category: l.category.name,
        contact: l.contact?.name ?? null,
        completedOn: l.status === 'COMPLETED' ? (pagoEm.get(l.id) ?? l.date) : null,
        chargedOn: cobrancas.get(l.id) ?? null,
      })),
      hoje,
      forecast(comNomes(), hoje, 30).lowest,
    );

  trocarLista(exemplos(hoje));
  // Duas entradas deste mês que só foram pagas depois de a Mintyo cobrar: o "recuperado" da demonstração
  lancamentos
    .filter((l) => l.type === 'INCOME' && l.status === 'COMPLETED' && l.date >= startOfMonth(hoje) && l.contact)
    .slice(0, 2)
    .forEach((l) => cobrancas.set(l.id, addDays(l.date, -3)));

  const previaExtrato = ({ accountId, file }: { accountId: string; file: string }) => {
    const movimentos = lerOfx(decodificarOfx(Uint8Array.from(atob(file), (c) => c.charCodeAt(0)).buffer));
    if (!movimentos.length) throw new ApiError(400, 'Não encontrei movimentos nesse arquivo. Baixe o extrato do banco em formato OFX.');
    const usados = new Set<string>();
    const items = movimentos.map((m, i) => {
      const item = {
        externalId: `${accountId}|${m.data}|${m.valorCentavos}|${m.descricao}|${i}`,
        date: m.data,
        type: (m.valorCentavos > 0 ? 'INCOME' : 'EXPENSE') as TransactionType,
        amountCents: Math.abs(m.valorCentavos),
        description: m.descricao,
      };
      if (importados.has(item.externalId)) return { ...item, status: 'imported' as const, matchId: null };
      const igual = lancamentos.find((l) => !usados.has(l.id) && l.type === item.type && l.amountCents === item.amountCents && l.date === item.date);
      if (!igual) return { ...item, status: 'new' as const, matchId: null };
      usados.add(igual.id);
      return { ...item, status: 'possible_duplicate' as const, matchId: igual.id };
    });
    return { fileHash: file.slice(-64), warning: null, ignored: 0, items };
  };

  const importarExtrato = ({ accountId, file, skip, include }: { accountId: string; file: string; skip: string[]; include: string[] }) => {
    const escolhidos = previaExtrato({ accountId, file }).items.filter((i) =>
      i.status === 'new' ? !skip.includes(i.externalId) : include.includes(i.externalId),
    );
    for (const i of escolhidos) {
      const dados: TransactionInput = {
        type: i.type, status: 'COMPLETED', amountCents: i.amountCents, date: i.date, paymentMethod: 'PIX',
        accountId, categoryId: categoria(i.type, 'Outros').id, description: i.description,
      };
      lancamentos.push(montarPorId(novoIdLancamento(), dados));
      importados.add(i.externalId);
    }
    return { imported: escolhidos.length };
  };

  const rotear = (path: string, { method = 'GET', body, query = {} }: RequestOptions): unknown => {
    const [, recurso, id, acao] = path.split('/');
    const rota = `${method} /${recurso}`;
    if (rota === 'GET /dashboard' && id === 'today') return hojeQuadro();
    if (rota === 'GET /dashboard' && id === 'ai-center') return central();
    if (rota === 'POST /charges') {
      const { transactionId } = body as { transactionId: string };
      if (!lancamentos.some((l) => l.id === transactionId && l.type === 'INCOME' && l.status === 'PENDING')) throw new ApiError(404, 'Entrada a receber não encontrada');
      if (!cobrancas.has(transactionId)) cobrancas.set(transactionId, hoje);
      return { id: crypto.randomUUID(), createdAt: new Date().toISOString() };
    }
    if (rota === 'GET /dashboard' && id === 'journey') return jornada();
    if (rota === 'GET /dashboard' && id === 'forecast') return previsao(Number(query.days ?? 90));
    if (rota === 'GET /dashboard' && id === 'result') return resultado(String(query.month ?? monthOf(hoje)));
    if (rota === 'GET /dashboard') return visaoGeral(String(query.date ?? hoje));
    if (rota === 'GET /accounts') return contas;
    if (rota === 'GET /categories') return categorias;
    if (rota === 'GET /contacts') return [...contatos].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    if (rota === 'POST /contacts') return contato((body as { name: string }).name);
    if (rota === 'POST /accounts') {
      const { name, kind } = body as { name: string; kind?: AccountKind };
      return conta(name, kind);
    }
    if (rota === 'POST /imports') {
      return acao === 'preview' ? previaExtrato(body as Parameters<typeof previaExtrato>[0]) : importarExtrato(body as Parameters<typeof importarExtrato>[0]);
    }
    if (rota === 'POST /categories' && id === 'rename') {
      const { type, from, to, ids } = body as { type: TransactionType; from: string; to: string; ids?: string[] };
      const destino = categoria(type, to);
      destino.name = to;
      const mudam = lancamentos.filter((l) => l.type === type && l.category.name.toLowerCase() === (from.toLowerCase() === to.toLowerCase() ? to : from).toLowerCase() && (!ids || ids.includes(l.id)));
      lancamentos = lancamentos.map((l) => (mudam.includes(l) ? { ...l, category: { ...l.category, id: destino.id, name: to } } : l));
      return { ids: mudam.map((l) => l.id) };
    }
    if (rota === 'POST /categories') {
      const { type, name } = body as { type: TransactionType; name: string };
      return categoria(type, name);
    }
    if (recurso === 'transactions') {
      if (method === 'GET' && !id) {
        const page = Number(query.page ?? 1);
        const pageSize = Number(query.pageSize ?? 100);
        return { items: ordenados().slice((page - 1) * pageSize, page * pageSize), total: lancamentos.length, page, pageSize } satisfies TransactionPage;
      }
      if (method === 'PUT') return trocarLista((body as { items: ItemTroca[] }).items);
      if (method === 'DELETE' && !id) {
        if (query.permanent) {
          apagados.clear();
          trocarLista([]);
          return { ids: [] };
        }
        const ids = lancamentos.map((l) => l.id);
        lancamentos.forEach((l) => apagados.set(l.id, l));
        lancamentos = [];
        return { ids };
      }
      if (method === 'POST' && id === 'restore') {
        const voltam = (body as { ids: string[] }).ids.flatMap((i) => apagados.get(i) ?? []);
        voltam.forEach((l) => apagados.delete(l.id));
        lancamentos.push(...voltam);
        return { total: voltam.length };
      }
      if (method === 'POST' && acao === 'restore') {
        const volta = apagados.get(id);
        if (!volta) throw naoExiste();
        apagados.delete(id);
        lancamentos.push(volta);
        return volta;
      }
      if (method === 'POST') {
        const dados = body as TransactionInput & { id: string };
        const novo = montarPorId(dados.id, dados);
        lancamentos.push(novo);
        return novo;
      }
      const atual = lancamentos.find((l) => l.id === id);
      if (!atual) throw naoExiste();
      if (method === 'PATCH') {
        const novo = { ...montarPorId(id, body as TransactionInput, atual), createdAt: atual.createdAt };
        if (novo.status !== atual.status) {
          if (novo.status === 'COMPLETED') pagoEm.set(id, hoje);
          else pagoEm.delete(id);
        }
        lancamentos = lancamentos.map((l) => (l.id === id ? novo : l));
        return novo;
      }
      if (method === 'DELETE') {
        apagados.set(id, atual);
        lancamentos = lancamentos.filter((l) => l.id !== id);
        return undefined;
      }
    }
    throw new ApiError(404, 'Isso não faz parte da demonstração');
  };

  return <T>(path: string, options: RequestOptions = {}): T => structuredClone(rotear(path, options)) as T;
}

function exemplos(hoje: DataISO): ItemTroca[] {
  let s = 42;
  const sorteio = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const entre = (min: number, max: number) => Math.floor(min + sorteio() * (max - min + 1));
  const um = <T,>(lista: readonly T[]) => lista[Math.floor(sorteio() * lista.length)];

  const itens: ItemTroca[] = [];
  const base = Date.now() - 1_000_000;
  const por = (type: TransactionType, date: DataISO, reais: number, categoryName: string, extra: Partial<ItemTroca> = {}) =>
    itens.push({
      id: novoIdLancamento(base + itens.length), type, date, amountCents: Math.round(reais * 100), categoryName,
      status: date <= hoje ? 'COMPLETED' : 'PENDING', paymentMethod: 'PIX', accountName: um(['Nubank PJ', 'Itaú']), accountKind: 'BANK', ...extra,
    });

  const CLIENTES = ['Clínica Sorriso', 'Loja Bela Vista', 'Studio Arte', 'Escola Aprender', 'Padaria Pão Quente'];
  const FORNECEDORES = ['Gráfica Sol', 'Distribuidora Norte'];
  const cliente = () => CLIENTES[itens.length % CLIENTES.length];

  const [ano, mes] = hoje.split('-').map(Number);
  for (let atras = 5; atras >= 0; atras--) {
    const inicio = new Date(Date.UTC(ano, mes - 1 - atras, 1)).toISOString().slice(0, 10);
    const dias = new Date(Date.UTC(ano, mes - atras, 0)).getUTCDate();
    const dia = (n: number) => addDays(inicio, Math.min(n, dias) - 1);

    for (let i = 0, n = entre(9, 12); i < n; i++) {
      por('INCOME', dia(entre(1, dias)), entre(3000, 18000), um(['Contratos mensais', 'Projetos', 'Consultoria']), { paymentMethod: um(['PIX', 'PIX', 'CREDIT'] as const), contactName: cliente() });
    }
    por('EXPENSE', dia(5), 38400, 'Folha de pagamento');
    por('EXPENSE', dia(5), 15000, 'Pró-labore');
    por('EXPENSE', dia(5), 6500, 'Aluguel', { contactName: 'Imobiliária Centro' });
    por('EXPENSE', dia(10), 1890, 'Softwares');
    por('EXPENSE', dia(20), 6200, 'Simples Nacional');
    for (let i = 0, n = entre(3, 6); i < n; i++) {
      por('EXPENSE', dia(entre(1, dias)), entre(500, 6000), um(['Fornecedores', 'Ferramentas', 'Marketing']), { paymentMethod: um(['PIX', 'DEBIT'] as const), contactName: FORNECEDORES[itens.length % 2] });
    }
    por('INVESTMENT', dia(15), 5000, 'Reserva', { accountName: 'Nubank PJ' });
  }

  por('EXPENSE', addDays(hoje, -3), 2865, 'Fornecedores', { status: 'PENDING', contactName: 'Gráfica Sol', description: 'Cartões e folders' });
  por('EXPENSE', hoje, 1200, 'Ferramentas', { status: 'PENDING' });
  por('EXPENSE', addDays(hoje, -8), 1240, 'Fornecedores', { contactName: 'Distribuidora Norte' });
  por('EXPENSE', addDays(hoje, -6), 1240, 'Fornecedores', { contactName: 'Distribuidora Norte' });
  por('INCOME', addDays(hoje, 3), 12500, 'Projetos', { contactName: 'Studio Arte', description: 'Site novo' });
  por('INCOME', addDays(hoje, -5), 7200, 'Consultoria', { status: 'PENDING', contactName: 'Clínica Sorriso' });
  por('INCOME', addDays(hoje, 12), 4300, 'Contratos mensais', { contactName: 'Escola Aprender' });
  por('EXPENSE', addDays(hoje, 9), 1450, 'Fornecedores', { contactName: 'Distribuidora Norte' });

  por('EXPENSE', addDays(hoje, -2), 640, 'Energia', { origin: 'ASSISTANT' });
  por('EXPENSE', addDays(hoje, -4), 9000, 'Marketing', { origin: 'ASSISTANT' });
  por('INCOME', addDays(hoje, -6), 4800, 'Projetos', { origin: 'ASSISTANT' });
  return itens;
}
