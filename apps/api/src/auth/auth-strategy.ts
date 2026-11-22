import type { Request } from 'express';

export interface AuthUser {
  id: string;
}

export type AuthenticatedRequest = Request & { user: AuthUser };

// Descobre quem fez o pedido; null quando não há usuário (o guarda responde 401).
export abstract class AuthStrategy {
  abstract authenticate(request: Request): Promise<AuthUser | null>;
}
