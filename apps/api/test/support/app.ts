import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { vi } from 'vitest';

export const ORIGEM_LIBERADA = 'http://localhost:5173';

// O ConfigModule valida o ambiente ao carregar o AppModule: o env vem antes do import.
export async function carregarApp(env: Record<string, string>) {
  Object.assign(process.env, env);
  vi.resetModules();
  const modulo = await import('../../src/app.module.js');
  const setup = await import('../../src/app.setup.js');
  const ref = await Test.createTestingModule({ imports: [modulo.AppModule] }).compile();
  const app = setup.configureApp(ref.createNestApplication<INestApplication<Server>>({ bodyParser: false }));
  await app.init();
  return app;
}
