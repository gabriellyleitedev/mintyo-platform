import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import ts from 'typescript';
import { defineConfig, type Plugin } from 'vitest/config';

// O Nest precisa dos metadados dos decorators (emitDecoratorMetadata), que o esbuild não gera.
function typescriptComDecorators(): Plugin {
  return {
    name: 'typescript-com-decorators',
    enforce: 'pre',
    transform(codigo, id) {
      if (!id.endsWith('.ts') || id.includes('node_modules')) return null;
      const saida = ts.transpileModule(codigo, {
        fileName: id,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2023,
          experimentalDecorators: true,
          emitDecoratorMetadata: true,
          sourceMap: true,
        },
      });
      return { code: saida.outputText, map: saida.sourceMapText };
    },
  };
}

// Só o DATABASE_URL vem do .env (no CI ele vem do ambiente); o resto cada teste define.
const DATABASE_URL = process.env.DATABASE_URL ?? (existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')).DATABASE_URL : undefined);

export default defineConfig({
  plugins: [typescriptComDecorators()],
  esbuild: false,
  test: {
    include: ['src/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
    environment: 'node',
    env: DATABASE_URL ? { DATABASE_URL } : {},
    // Subir a API carrega o cliente do Prisma; com os testes em paralelo passa dos 10 s padrão.
    hookTimeout: 30_000,
  },
});
