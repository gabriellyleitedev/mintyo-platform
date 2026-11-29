// Mede GET /dashboard/overview na API compilada (dist), como roda em produção.
// Uso: npm run bench:dashboard -w @mintyo/api  (precisa do banco do Docker ligado)
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from '../src/generated/prisma/client.js';

try {
  process.loadEnvFile('.env');
} catch {
  // variáveis já vêm do ambiente
}
if (process.env.NODE_ENV === 'production') throw new Error('O benchmark não roda em produção.');
if (!existsSync('dist/main.js')) throw new Error('Rode o build antes: npm run build -w @mintyo/api');

const LANCAMENTOS_POR_USUARIO = 5000;
const AQUECIMENTO = 20;
const MEDIDAS = 200;
const META_P95_MS = 200;
const DATA = '2026-11-17';
const PORTA = 3999;
// Usuários só do benchmark: recriados a cada rodada e apagados no fim.
const USUARIOS = ['0193a5b0-0000-7000-8000-0000000b0001', '0193a5b0-0000-7000-8000-0000000b0002'];

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

// Semente fixa: toda rodada mede exatamente os mesmos dados.
function gerador(semente: number) {
  let s = semente;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function apagarUsuarios() {
  await prisma.transaction.deleteMany({ where: { userId: { in: USUARIOS } } });
  await prisma.user.deleteMany({ where: { id: { in: USUARIOS } } });
}

async function semear(userId: string, semente: number) {
  const aleatorio = gerador(semente);
  await prisma.user.create({
    data: { id: userId, email: `bench-${semente}@mintyo.dev`, passwordHash: '!', firstName: 'Bench', lastName: String(semente), settings: { create: {} } },
  });
  const contas = await Promise.all(
    ['Nubank PJ', 'Itaú'].map((name) => prisma.account.create({ data: { userId, name, normalizedName: name.toLowerCase() } })),
  );
  const categorias = await Promise.all(
    (['INCOME', 'EXPENSE', 'INVESTMENT'] as const).map((type) =>
      prisma.category.create({ data: { userId, type, name: type, normalizedName: type.toLowerCase() } }),
    ),
  );

  const inicio = Date.UTC(2025, 0, 1);
  const dados: Prisma.TransactionCreateManyInput[] = Array.from({ length: LANCAMENTOS_POR_USUARIO }, () => {
    const categoria = categorias[Math.floor(aleatorio() * categorias.length)];
    return {
      userId,
      type: categoria.type,
      status: aleatorio() < 0.8 ? 'COMPLETED' : 'PENDING',
      amountCents: BigInt(1 + Math.floor(aleatorio() * 500_000)),
      date: new Date(inicio + Math.floor(aleatorio() * 730) * 86_400_000),
      paymentMethod: 'PIX',
      accountId: contas[Math.floor(aleatorio() * contas.length)].id,
      categoryId: categoria.id,
    };
  });
  await prisma.transaction.createMany({ data: dados });
}

async function esperarApi(url: string) {
  for (let tentativa = 0; tentativa < 60; tentativa++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // ainda subindo
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('A API não respondeu em 30 s.');
}

const percentil = (ordenado: number[], p: number) => ordenado[Math.min(ordenado.length - 1, Math.ceil((p / 100) * ordenado.length) - 1)];

async function main() {
  console.log(`Preparando ${USUARIOS.length} usuários com ${LANCAMENTOS_POR_USUARIO} lançamentos cada...`);
  await apagarUsuarios();
  await semear(USUARIOS[0], 1);
  await semear(USUARIOS[1], 2);

  const api = spawn(process.execPath, ['dist/main.js'], {
    env: { ...process.env, NODE_ENV: 'development', AUTH_MODE: 'dev', DEV_USER_ID: USUARIOS[0], PORT: String(PORTA), RATE_LIMIT_PER_MINUTE: '100000' },
    stdio: ['ignore', 'ignore', 'inherit'],
  });

  try {
    const base = `http://localhost:${PORTA}/api/v1`;
    await esperarApi(`${base}/health`);
    const url = `${base}/dashboard/overview?date=${DATA}`;

    const tempos: number[] = [];
    for (let i = 0; i < AQUECIMENTO + MEDIDAS; i++) {
      const inicio = performance.now();
      const resposta = await fetch(url);
      await resposta.arrayBuffer();
      const ms = performance.now() - inicio;
      if (!resposta.ok) throw new Error(`Resposta ${resposta.status}`);
      if (i >= AQUECIMENTO) tempos.push(ms);
    }

    const ordenado = [...tempos].sort((a, b) => a - b);
    const p50 = percentil(ordenado, 50);
    const p95 = percentil(ordenado, 95);
    const fmt = (ms: number) => `${ms.toFixed(1)} ms`;
    console.log(`\nGET /dashboard/overview (${LANCAMENTOS_POR_USUARIO} lançamentos, ${AQUECIMENTO} de aquecimento + ${MEDIDAS} medidas)`);
    console.log(`  p50: ${fmt(p50)}   p95: ${fmt(p95)}   máx: ${fmt(ordenado.at(-1) ?? 0)}`);
    console.log(p95 < META_P95_MS ? `  ✔ dentro da meta (p95 < ${META_P95_MS} ms)` : `  ⚠ acima da meta (p95 < ${META_P95_MS} ms); não bloqueia`);
  } finally {
    api.kill();
    await apagarUsuarios();
    await prisma.$disconnect();
  }
}

await main();
