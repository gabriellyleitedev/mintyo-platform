import { Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.js';
import { PrismaService } from '../../prisma/prisma.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
export const TRASH_DAYS = 7;
const EVERY_MS = 6 * 60 * 60 * 1000;

// Apaga de vez o que não serve mais. Roda ao subir (a API grátis reinicia sempre) e a cada 6 h.
@Injectable()
export class CleanupService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(CleanupService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  onApplicationBootstrap() {
    if (this.config.get('NODE_ENV', { infer: true }) === 'test') return;
    const safeRun = () => void this.run().catch((error: unknown) => this.logger.error(`Falha na limpeza: ${error instanceof Error ? error.message : String(error)}`));
    safeRun();
    this.timer = setInterval(safeRun, EVERY_MS);
    this.timer.unref();
  }

  onApplicationShutdown() {
    clearInterval(this.timer);
  }

  async run(now = new Date()): Promise<void> {
    const before = (ms: number) => new Date(now.getTime() - ms);
    await this.prisma.transaction.deleteMany({ where: { deletedAt: { lt: before(TRASH_DAYS * DAY_MS) } } });
    await this.prisma.refreshToken.deleteMany({ where: { expiresAt: { lt: now } } });
    // O contador diário de códigos mora na linha: só sai depois que o dia dele acabou
    await this.prisma.emailCode.deleteMany({ where: { expiresAt: { lt: now }, windowStart: { lt: before(DAY_MS) } } });
    await this.prisma.loginAttempt.deleteMany({ where: { updatedAt: { lt: before(DAY_MS) } } });
  }
}
