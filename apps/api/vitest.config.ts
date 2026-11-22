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

export default defineConfig({
  plugins: [typescriptComDecorators()],
  esbuild: false,
  test: {
    include: ['src/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
    environment: 'node',
  },
});
