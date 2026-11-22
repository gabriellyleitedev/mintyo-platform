import type { AuthUser } from './auth-strategy.js';
import { AuthStrategy } from './auth-strategy.js';

// O login de verdade ainda não existe: com AUTH_MODE=jwt toda rota protegida responde 401.
export class JwtAuthStrategy extends AuthStrategy {
  authenticate(): Promise<AuthUser | null> {
    return Promise.resolve(null);
  }
}
