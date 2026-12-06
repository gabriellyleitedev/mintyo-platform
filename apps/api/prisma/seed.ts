import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from '../src/generated/prisma/client.js';
import { cleanName, normalizeName } from '../src/common/text/normalize-name.js';
import { hashPassword } from '../src/auth/password.js';

if (process.env.NODE_ENV === 'production') {
  throw new Error('O seed não roda em produção.');
}
try {
  process.loadEnvFile('.env');
} catch {
  // variáveis já vêm do ambiente
}

export const SEED_USERS = {
  dev: { id: '0193a5b0-0000-7000-8000-000000000001', email: 'teste@mintyo.dev', firstName: 'Gabrielly', lastName: 'Leite', nickname: 'Gabi' },
  other: { id: '0193a5b0-0000-7000-8000-000000000002', email: 'outro@mintyo.dev', firstName: 'Bruno', lastName: 'Lima', nickname: 'Bruno' },
} as const;

// Senha só de desenvolvimento (o seed recusa produção); está no README.
export const SENHA_DEV = 'mintyo-dev-123';

// Gerador com semente fixa: o mesmo seed sempre gera os mesmos dados.
function gerador(semente: number) {
  let s = semente;
  const proximo = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    entre: (min: number, max: number) => Math.floor(min + proximo() * (max - min + 1)),
    item: <T>(lista: readonly T[]) => lista[Math.floor(proximo() * lista.length)],
  };
}

function hojeEmSaoPaulo(): Date {
  const texto = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  return new Date(`${texto}T00:00:00Z`);
}

const somarDias = (data: Date, dias: number) => new Date(data.getTime() + dias * 86_400_000);
const reais = (valor: number) => BigInt(Math.round(valor * 100));

interface Perfil {
  semente: number;
  contas: string[];
  entradas: string[];
  saidasFixas: { nome: string; valor: number; dia: number }[];
  saidasVariaveis: string[];
  faixaEntrada: [number, number];
}

const PERFIS: Record<keyof typeof SEED_USERS, Perfil> = {
  dev: {
    semente: 42,
    contas: ['Nubank PJ', 'Itaú'],
    entradas: ['Vendas', 'Serviços', 'Pix de clientes'],
    saidasFixas: [
      { nome: 'Simples Nacional', valor: 75.9, dia: 20 },
      { nome: 'Aluguel', valor: 950, dia: 5 },
      { nome: 'Internet', valor: 119.9, dia: 10 },
    ],
    saidasVariaveis: ['Fornecedor', 'Material', 'Transporte'],
    faixaEntrada: [80, 1500],
  },
  other: {
    semente: 7,
    contas: ['Bradesco'],
    entradas: ['Consultoria'],
    saidasFixas: [{ nome: 'Simples Nacional', valor: 75.9, dia: 20 }],
    saidasVariaveis: ['Software'],
    faixaEntrada: [2000, 6000],
  },
};

async function semear(prisma: PrismaClient, chave: keyof typeof SEED_USERS) {
  const usuario = SEED_USERS[chave];
  const perfil = PERFIS[chave];
  const aleatorio = gerador(perfil.semente);
  const hoje = hojeEmSaoPaulo();

  // Recria do zero: rodar o seed de novo não duplica nada.
  await prisma.user.deleteMany({ where: { id: usuario.id } });
  const { nickname, ...dados } = usuario;
  await prisma.user.create({ data: { ...dados, passwordHash: await hashPassword(SENHA_DEV), emailVerifiedAt: new Date(), settings: { create: { nickname } } } });

  const contas = await Promise.all(
    [...perfil.contas.map((nome) => ({ nome, kind: 'BANK' as const })), { nome: 'Espécie', kind: 'CASH' as const }].map(({ nome, kind }) =>
      prisma.account.create({ data: { userId: usuario.id, name: cleanName(nome), normalizedName: normalizeName(nome), kind } }),
    ),
  );
  await prisma.userSettings.update({ where: { userId: usuario.id }, data: { defaultAccountId: contas[0].id } });

  const categorias = new Map<string, string>();
  const categoria = async (type: Prisma.CategoryCreateManyInput['type'], nome: string) => {
    const chaveCategoria = `${type}:${normalizeName(nome)}`;
    const existente = categorias.get(chaveCategoria);
    if (existente) return existente;
    const criada = await prisma.category.create({ data: { userId: usuario.id, type, name: cleanName(nome), normalizedName: normalizeName(nome) } });
    categorias.set(chaveCategoria, criada.id);
    return criada.id;
  };

  const lancamentos: Prisma.TransactionCreateManyInput[] = [];
  const conta = () => aleatorio.item(contas.filter((c) => c.kind === 'BANK')).id;
  const status = (data: Date) => (data <= hoje ? 'COMPLETED' : 'PENDING');

  for (let mes = 5; mes >= 0; mes--) {
    const inicio = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() - mes, 1));
    const diasNoMes = new Date(Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth() + 1, 0)).getUTCDate();

    for (let i = 0, n = aleatorio.entre(8, 14); i < n; i++) {
      const date = somarDias(inicio, aleatorio.entre(0, diasNoMes - 1));
      lancamentos.push({
        userId: usuario.id, type: 'INCOME', status: status(date), date,
        amountCents: reais(aleatorio.entre(perfil.faixaEntrada[0], perfil.faixaEntrada[1])),
        paymentMethod: aleatorio.item(['PIX', 'PIX', 'CREDIT', 'DEBIT'] as const),
        accountId: conta(), categoryId: await categoria('INCOME', aleatorio.item(perfil.entradas)),
      });
    }
    for (const fixa of perfil.saidasFixas) {
      const date = somarDias(inicio, Math.min(fixa.dia, diasNoMes) - 1);
      lancamentos.push({
        userId: usuario.id, type: 'EXPENSE', status: status(date), date, amountCents: reais(fixa.valor),
        paymentMethod: 'PIX', accountId: conta(), categoryId: await categoria('EXPENSE', fixa.nome),
      });
    }
    for (let i = 0, n = aleatorio.entre(3, 6); i < n; i++) {
      const date = somarDias(inicio, aleatorio.entre(0, diasNoMes - 1));
      lancamentos.push({
        userId: usuario.id, type: 'EXPENSE', status: status(date), date, amountCents: reais(aleatorio.entre(40, 600)),
        paymentMethod: aleatorio.item(['PIX', 'DEBIT', 'CASH'] as const), accountId: conta(),
        categoryId: await categoria('EXPENSE', aleatorio.item(perfil.saidasVariaveis)),
      });
    }
    const investimento = somarDias(inicio, 14);
    lancamentos.push({
      userId: usuario.id, type: 'INVESTMENT', status: status(investimento), date: investimento, amountCents: reais(200),
      paymentMethod: 'PIX', accountId: contas[0].id, categoryId: await categoria('INVESTMENT', 'Reserva'),
    });
  }

  // Duas contas atrasadas para a Fila Inteligente ter o que mostrar
  for (const [dias, nome, valor] of [[-3, 'Fornecedor', 286.5], [-1, 'Material', 120]] as const) {
    lancamentos.push({
      userId: usuario.id, type: 'EXPENSE', status: 'PENDING', date: somarDias(hoje, dias), amountCents: reais(valor),
      paymentMethod: 'PIX', accountId: conta(), categoryId: await categoria('EXPENSE', nome),
    });
  }

  // Clientes atrasados e contas a vencer: o painel Hoje tem o que sugerir
  for (const [dias, nome, valor] of [[-12, 'Serviços', 4800], [-5, 'Vendas', 2400], [2, 'Serviços', 3200]] as const) {
    lancamentos.push({
      userId: usuario.id, type: 'INCOME', status: 'PENDING', date: somarDias(hoje, dias), amountCents: reais(valor),
      paymentMethod: 'PIX', accountId: conta(), categoryId: await categoria('INCOME', nome),
    });
  }
  for (const [dias, nome, valor] of [[1, 'Fornecedor', 1900], [4, 'Material', 650]] as const) {
    lancamentos.push({
      userId: usuario.id, type: 'EXPENSE', status: 'PENDING', date: somarDias(hoje, dias), amountCents: reais(valor),
      paymentMethod: 'PIX', accountId: conta(), categoryId: await categoria('EXPENSE', nome),
    });
  }

  await prisma.transaction.createMany({ data: lancamentos });
  return lancamentos.length;
}

async function main() {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    for (const chave of Object.keys(SEED_USERS) as (keyof typeof SEED_USERS)[]) {
      const total = await semear(prisma, chave);
      console.log(`${SEED_USERS[chave].email}: ${total} lançamentos`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

void main();
