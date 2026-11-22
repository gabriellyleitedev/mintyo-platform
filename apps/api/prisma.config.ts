import { defineConfig, env } from 'prisma/config';

try {
  process.loadEnvFile('.env');
} catch {
  // sem .env: as variáveis vêm do ambiente (CI, produção)
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  // Migrações usam a conexão direta (sem pooling) quando houver uma, como no Neon
  datasource: {
    url: process.env.DIRECT_URL ?? env('DATABASE_URL'),
  },
});
