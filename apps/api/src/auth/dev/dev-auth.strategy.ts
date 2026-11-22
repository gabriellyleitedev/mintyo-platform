import type { Env } from '../../config/env.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthUser } from '../auth-strategy.js';
import { AuthStrategy } from '../auth-strategy.js';

// Usuário de teste fixo. Só para desenvolvimento e testes: nunca roda em produção.
export class DevAuthStrategy extends AuthStrategy {
  private constructor(private readonly user: AuthUser) {
    super();
  }

  // Confere de novo o ambiente (além do env.ts) e se o usuário existe, para a API não subir num estado inválido.
  static async create(nodeEnv: Env['NODE_ENV'], userId: string | undefined, prisma: Pick<PrismaService, 'user'>) {
    if (nodeEnv === 'production') throw new Error('O usuário de teste não pode ser usado em produção.');
    if (!userId) throw new Error('DEV_USER_ID não configurado.');

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new Error(`DEV_USER_ID ${userId} não existe no banco. Rode: npm run db:seed -w @treeyo/api`);

    return new DevAuthStrategy(user);
  }

  authenticate(): Promise<AuthUser | null> {
    return Promise.resolve(this.user);
  }
}
