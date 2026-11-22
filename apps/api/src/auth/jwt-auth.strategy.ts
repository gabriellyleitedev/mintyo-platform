import type { Request } from 'express';
import type { AuthUser } from './auth-strategy.js';
import { AuthStrategy } from './auth-strategy.js';
import { verifyAccessToken } from './jwt.js';

// Login de verdade: "Authorization: Bearer <token de acesso>".
export class JwtAuthStrategy extends AuthStrategy {
  constructor(private readonly secret: string) {
    super();
  }

  async authenticate(request: Request): Promise<AuthUser | null> {
    const [scheme, token] = (request.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) return null;
    const id = await verifyAccessToken(this.secret, token);
    return id ? { id } : null;
  }
}
