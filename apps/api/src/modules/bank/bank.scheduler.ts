import { Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.js';
import { billsNotice, movementNotices } from '../../domain/avisos.js';
import { todayIn } from '../../domain/dates.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PushService } from '../push/push.service.js';
import { BankService } from './bank.service.js';

const EVERY = 60 * 60_000;
const FIRST_DIGEST_HOUR = 8;

/** De hora em hora: traz o banco sozinho e avisa nos aparelhos */
@Injectable()
export class BankScheduler implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(BankScheduler.name);
  private timers: NodeJS.Timeout[] = [];

  constructor(
    private readonly bank: BankService,
    private readonly push: PushService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  onApplicationBootstrap() {
    if (this.config.get('NODE_ENV', { infer: true }) === 'test') return;
    this.timers = [setTimeout(() => void this.run(), 30_000), setInterval(() => void this.run(), EVERY)];
  }

  onApplicationShutdown() {
    this.timers.forEach((t) => clearTimeout(t));
  }

  async run(): Promise<void> {
    try {
      await this.importBank();
      await this.dailyDigest();
    } catch (error) {
      this.logger.warn(`Rotina automática falhou: ${error instanceof Error ? error.message : 'erro desconhecido'}`);
    }
  }

  private async importBank() {
    const userId = await this.bank.ownerId();
    if (!userId) return;
    const news = await this.bank.syncAutomatically(userId);
    const settings = await this.prisma.userSettings.findUnique({ where: { userId }, select: { usage: true } });
    for (const notice of movementNotices(news, settings?.usage === 'PERSONAL')) {
      await this.push.notify(userId, { ...notice, url: '/movimentacoes' });
    }
  }

  private async dailyDigest() {
    const devices = await this.prisma.pushDevice.findMany({
      distinct: ['userId'],
      select: { userId: true, lastDigest: true, user: { select: { settings: { select: { timezone: true } } } } },
    });
    for (const { userId, lastDigest, user } of devices) {
      const timeZone = user.settings?.timezone ?? 'America/Sao_Paulo';
      const today = todayIn(timeZone);
      const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
      if (lastDigest === today || hour < FIRST_DIGEST_HOUR) continue;
      const rows = await this.prisma.transaction.findMany({
        where: { userId, deletedAt: null, status: 'PENDING', type: 'EXPENSE', account: { kind: { not: 'CREDIT_CARD' } } },
        select: { date: true, amountCents: true },
      });
      const notice = billsNotice(rows.map((r) => ({ date: r.date.toISOString().slice(0, 10), amountCents: Number(r.amountCents) })), today);
      if (notice) await this.push.notify(userId, { ...notice, url: '/contas' });
      await this.prisma.pushDevice.updateMany({ where: { userId }, data: { lastDigest: today } });
    }
  }
}
