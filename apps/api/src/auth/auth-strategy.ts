import type { Request } from 'express';

export interface AuthUser {
  id: string;
}

export type AuthenticatedRequest = Request & { user: AuthUser };

export abstract class AuthStrategy {
  abstract authenticate(request: Request): Promise<AuthUser | null>;
}
