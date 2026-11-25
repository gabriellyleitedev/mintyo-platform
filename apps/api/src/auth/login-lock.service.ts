import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export const MAX_FAILURES = 3;
export const LOCK_MS = 15 * 60 * 1000;

const emailHash = (email: string) => createHash('sha256').update(email).digest('hex');

export interface Attempt {
  failures: number;
  blocked: boolean;
}

@Injectable()
export class LoginLockService {
  constructor(private readonly prisma: PrismaService) {}

  // Conta a tentativa ANTES de conferir a senha: chutes em paralelo não passam de 3. Bloqueio vencido recomeça do zero.
  async begin(email: string): Promise<Attempt> {
    const [row] = await this.prisma.$queryRaw<{ failures: number; lockedUntil: Date | null }[]>`
      INSERT INTO login_attempts ("emailHash", failures, "updatedAt")
      VALUES (${emailHash(email)}, 1, now() AT TIME ZONE 'UTC')
      ON CONFLICT ("emailHash") DO UPDATE SET
        failures = CASE WHEN login_attempts."lockedUntil" <= now() AT TIME ZONE 'UTC' THEN 1 ELSE login_attempts.failures + 1 END,
        "lockedUntil" = CASE WHEN login_attempts."lockedUntil" <= now() AT TIME ZONE 'UTC' THEN NULL ELSE login_attempts."lockedUntil" END,
        "updatedAt" = now() AT TIME ZONE 'UTC'
      RETURNING failures, "lockedUntil"`;
    return { failures: row.failures, blocked: row.lockedUntil !== null || row.failures > MAX_FAILURES };
  }

  async lock(email: string): Promise<void> {
    await this.prisma.loginAttempt.update({ where: { emailHash: emailHash(email) }, data: { lockedUntil: new Date(Date.now() + LOCK_MS) } });
  }

  async isLocked(email: string): Promise<boolean> {
    return (await this.prisma.loginAttempt.count({ where: { emailHash: emailHash(email), lockedUntil: { gt: new Date() } } })) > 0;
  }

  async clear(email: string): Promise<void> {
    await this.prisma.loginAttempt.deleteMany({ where: { emailHash: emailHash(email) } });
  }
}
