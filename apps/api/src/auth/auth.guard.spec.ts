import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { AuthGuard } from './auth.guard.js';
import type { AuthUser } from './auth-strategy.js';
import { AuthStrategy } from './auth-strategy.js';
import { Public } from './decorators.js';

class EstrategiaFixa extends AuthStrategy {
  constructor(private readonly user: AuthUser | null) {
    super();
  }
  authenticate() {
    return Promise.resolve(this.user);
  }
}

class Rotas {
  protegida(this: void) {}
  @Public()
  publica(this: void) {}
}

function contexto(rota: keyof Rotas, request: Record<string, unknown> = {}) {
  return {
    getHandler: () => Rotas.prototype[rota],
    getClass: () => Rotas,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('AuthGuard', () => {
  it('libera rota @Public() sem usuário', async () => {
    const guard = new AuthGuard(new Reflector(), new EstrategiaFixa(null));
    await expect(guard.canActivate(contexto('publica'))).resolves.toBe(true);
  });

  it('responde 401 em rota protegida sem usuário', async () => {
    const guard = new AuthGuard(new Reflector(), new EstrategiaFixa(null));
    await expect(guard.canActivate(contexto('protegida'))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('coloca o usuário no pedido', async () => {
    const request: Record<string, unknown> = {};
    const guard = new AuthGuard(new Reflector(), new EstrategiaFixa({ id: 'ana' }));
    await expect(guard.canActivate(contexto('protegida', request))).resolves.toBe(true);
    expect(request.user).toEqual({ id: 'ana' });
  });
});
